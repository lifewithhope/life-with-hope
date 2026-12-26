
import { supabase } from './supabase-client.js';

const $ = id => document.getElementById(id);

let currentUser = null;
let supabaseRecords = [];
let localHealthRecords = [];
let mealRecords = [];
let foodIntakeRecords = [];
let fluidIntakeRecords = [];
let medicalRecords = [];
let laboratoryRecords = [];

let groceryRecords = [];
let inventoryRecords = [];
let substitutionRecords = [];
let reminderRecords = [];
let templateRecords = [];
let recipeRecords = [];
let weeklyBudget = 0;

const statusEl = $('statusMessage');
const profileForm = $('profileForm');

const DB_NAME = 'LifeWithHopeDB';
const DB_VERSION = 1;
const DB_STORE = 'attachments';

const MEDICAL_KEY = 'lwh_medical_records';
const LAB_KEY = 'lwh_laboratory_records';

const MEAL_PLANNER_KEYS = {
    meals: 'plannedRecipes',
    food: 'lifeWithHopeFoodIntake',
    fluids: 'lifeWithHopeFluidIntake',
    groceries: 'lifeWithHopeGroceries',
    inventory: 'lifeWithHopeInventory',
    substitutions: 'lifeWithHopeSubstitutions',
    reminders: 'lifeWithHopeReminders',
    templates: 'lifeWithHopeMealTemplates',
    recipes: 'lifeWithHopeRecipes',
    budget: 'lifeWithHopeWeeklyBudget'
};

// =====================================
// GENERAL HELPERS
// =====================================

function makeId() {
    if (crypto.randomUUID) return crypto.randomUUID();

    return 'record_' + Date.now() + '_' +
        Math.random().toString(36).slice(2);
}

function getTodayString() {
    const now = new Date();

    return [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, '0'),
        String(now.getDate()).padStart(2, '0')
    ].join('-');
}

function dateToISO(value) {
    if (!value) return '';

    const text = String(value).trim();
    const match = text.match(/^(\d{4}-\d{2}-\d{2})/);

    if (match) return match[1];

    const parsed = new Date(text);

    if (Number.isNaN(parsed.getTime())) return '';

    return [
        parsed.getFullYear(),
        String(parsed.getMonth() + 1).padStart(2, '0'),
        String(parsed.getDate()).padStart(2, '0')
    ].join('-');
}

function formatDate(value, time = '') {
    if (!value) return 'Date unavailable';

    const dateValue = time
        ? `${dateToISO(value)}T${time}`
        : /^\d{4}-\d{2}-\d{2}$/.test(String(value))
            ? `${value}T00:00:00`
            : value;

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleString('en-PH', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
    });
}

function escapeText(value) {
    return String(value ?? '');
}

function safeFileName(name) {
    return String(name || 'attachment')
        .replace(/[\\/:*?"<>|]/g, '_');
}

function say(message, type = 'info') {
    if (!statusEl) return;

    statusEl.className = `alert alert-${type} mt-3`;
    statusEl.textContent = message;
    statusEl.classList.remove('d-none');
}

function createElement(tag, className = '', text = '') {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined && text !== null) {
        element.textContent = String(text);
    }

    return element;
}

function formatCurrency(value) {
    const amount = Number(value);

    if (!Number.isFinite(amount)) return 'Not specified';

    return amount.toLocaleString('en-PH', {
        style: 'currency',
        currency: 'PHP'
    });
}

function formatNutrition(nutrition) {
    if (!nutrition) return '';

    if (typeof nutrition === 'string') return nutrition;

    if (typeof nutrition !== 'object') return String(nutrition);

    const labels = {
        calories: 'Calories',
        protein: 'Protein',
        carbs: 'Carbohydrates',
        fat: 'Fat',
        sodium: 'Sodium',
        potassium: 'Potassium',
        phosphorus: 'Phosphorus',
        fiber: 'Fiber'
    };

    return Object.entries(labels)
        .filter(([key]) =>
            nutrition[key] !== undefined &&
            nutrition[key] !== null &&
            nutrition[key] !== ''
        )
        .map(([key, label]) => `${label}: ${nutrition[key]}`)
        .join('\n');
}

// =====================================
// DATE FILTER
// =====================================

function getSelectedDateMode() {
    return $('dateFilter')?.value || 'today';
}

function recordMatchesDate(dateValue) {
    const mode = getSelectedDateMode();

    if (mode === 'all') return true;

    const recordDate = dateToISO(dateValue);

    if (!recordDate) return false;

    if (mode === 'specific') {
        return recordDate === $('specificDate')?.value;
    }

    return recordDate === getTodayString();
}

function updateFilterDescription() {
    const description = $('filterDescription');
    if (!description) return;

    const mode = getSelectedDateMode();

    if (mode === 'all') {
        description.textContent = 'Showing all available records.';
    } else if (mode === 'specific') {
        description.textContent =
            $('specificDate')?.value
                ? `Showing records for ${$('specificDate').value}.`
                : 'Please select a date.';
    } else {
        description.textContent =
            `Showing records for today (${getTodayString()}).`;
    }
}

function applyDateFilter() {
    updateFilterDescription();

    renderHealthSections();
    renderMealPlans();
    renderMedicalRecords();
    renderLaboratoryRecords();
    renderMealPlannerDashboard();
}

// =====================================
// LOCAL STORAGE HELPERS
// =====================================

function readLocalStorage(key) {
    try {
        const result = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(result) ? result : [];
    } catch (error) {
        console.error('Storage read error:', key, error);
        return [];
    }
}

function readLocalValue(key, fallback = null) {
    try {
        const value = localStorage.getItem(key);

        if (value === null) return fallback;

        return JSON.parse(value);
    } catch (error) {
        console.error('Storage read error:', key, error);
        return fallback;
    }
}

function saveLocalStorage(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}

function getProfileStorageKey() {
    return currentUser
        ? `lwh_patient_profile_${currentUser.id}`
        : 'lwh_patient_profile';
}

function loadProfile() {
    try {
        return JSON.parse(
            localStorage.getItem(getProfileStorageKey()) || '{}'
        );
    } catch {
        return {};
    }
}

function saveProfile(profile) {
    localStorage.setItem(
        getProfileStorageKey(),
        JSON.stringify(profile)
    );
}

// =====================================
// MEAL PLANNER DATA
// =====================================

function loadMealPlannerData() {
    mealRecords = readLocalStorage(MEAL_PLANNER_KEYS.meals);
    foodIntakeRecords = readLocalStorage(MEAL_PLANNER_KEYS.food);
    fluidIntakeRecords = readLocalStorage(MEAL_PLANNER_KEYS.fluids);

    groceryRecords = readLocalStorage(MEAL_PLANNER_KEYS.groceries);
    inventoryRecords = readLocalStorage(MEAL_PLANNER_KEYS.inventory);
    substitutionRecords = readLocalStorage(MEAL_PLANNER_KEYS.substitutions);
    reminderRecords = readLocalStorage(MEAL_PLANNER_KEYS.reminders);
    templateRecords = readLocalStorage(MEAL_PLANNER_KEYS.templates);
    recipeRecords = readLocalStorage(MEAL_PLANNER_KEYS.recipes);

    const budgetValue = readLocalValue(MEAL_PLANNER_KEYS.budget, 0);
    weeklyBudget = Number(budgetValue) || 0;
}

// =====================================
// INDEXEDDB - FILE ATTACHMENTS
// =====================================

function openAttachmentDB() {
    return new Promise((resolve, reject) => {
        if (!window.indexedDB) {
            reject(new Error('IndexedDB is not supported by this browser.'));
            return;
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = () => {
            const db = request.result;

            if (!db.objectStoreNames.contains(DB_STORE)) {
                db.createObjectStore(DB_STORE, {
                    keyPath: 'id'
                });
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function saveAttachment(file) {
    if (!file) return null;

    const db = await openAttachmentDB();

    const attachment = {
        id: makeId(),
        name: safeFileName(file.name),
        type: file.type || 'application/octet-stream',
        size: file.size,
        blob: file
    };

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(DB_STORE, 'readwrite');

        transaction.objectStore(DB_STORE).put(attachment);

        transaction.oncomplete = () => {
            db.close();
            resolve({
                id: attachment.id,
                name: attachment.name,
                type: attachment.type,
                size: attachment.size
            });
        };

        transaction.onerror = () => {
            db.close();
            reject(transaction.error);
        };
    });
}

async function getAttachment(id) {
    if (!id) return null;

    const db = await openAttachmentDB();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(DB_STORE, 'readonly');
        const request = transaction.objectStore(DB_STORE).get(id);

        request.onsuccess = () => {
            const result = request.result || null;
            db.close();
            resolve(result);
        };

        request.onerror = () => {
            db.close();
            reject(request.error);
        };
    });
}

async function deleteAttachment(id) {
    if (!id) return;

    const db = await openAttachmentDB();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(DB_STORE, 'readwrite');

        transaction.objectStore(DB_STORE).delete(id);

        transaction.oncomplete = () => {
            db.close();
            resolve();
        };

        transaction.onerror = () => {
            db.close();
            reject(transaction.error);
        };
    });
}

async function openAttachment(id) {
    try {
        const attachment = await getAttachment(id);

        if (!attachment || !attachment.blob) {
            alert('The uploaded file could not be found.');
            return;
        }

        const url = URL.createObjectURL(attachment.blob);
        const opened = window.open(url, '_blank');

        if (!opened) {
            const link = document.createElement('a');
            link.href = url;
            link.download = attachment.name;
            link.click();
        }

        setTimeout(() => URL.revokeObjectURL(url), 60000);

    } catch (error) {
        console.error(error);
        alert('Unable to open attachment: ' + error.message);
    }
}

function validateUpload(file) {
    if (!file) return true;

    const allowed = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];

    if (!allowed.includes(file.type)) {
        alert('Please upload an image, PDF, DOC, or DOCX file.');
        return false;
    }

    if (file.size > 10 * 1024 * 1024) {
        alert('Maximum upload size is 10 MB per file.');
        return false;
    }

    return true;
}

// =====================================
// PROFILE
// =====================================

const profileFields = [
    ['fullName', 'Full Name'],
    ['dateOfBirth', 'Date of Birth'],
    ['age', 'Age'],
    ['gender', 'Gender'],
    ['nationality', 'Nationality'],
    ['civilStatus', 'Civil Status'],
    ['contactNumber', 'Contact Number'],
    ['profileEmail', 'Email Address'],
    ['address', 'Address'],
    ['emergencyName', 'Emergency Contact Name'],
    ['emergencyRelationship', 'Relationship'],
    ['emergencyPhone', 'Emergency Contact Number'],
    ['emergencyAltPhone', 'Alternative Contact Number'],
    ['emergencyAddress', 'Emergency Contact Address'],
    ['primaryDiagnosis', 'Primary Diagnosis'],
    ['otherConditions', 'Other Medical Conditions'],
    ['allergies', 'Allergies'],
    ['physician', 'Attending Physician'],
    ['hospital', 'Hospital / Clinic'],
    ['philhealthNumber', 'PhilHealth Number'],
    ['medicalNotes', 'Additional Medical Information']
];

function calculateAge(dateOfBirth) {
    if (!dateOfBirth) return '';

    const birth = new Date(`${dateOfBirth}T00:00:00`);

    if (Number.isNaN(birth.getTime())) return '';

    const today = new Date();

    let age = today.getFullYear() - birth.getFullYear();

    if (
        today.getMonth() < birth.getMonth() ||
        (
            today.getMonth() === birth.getMonth() &&
            today.getDate() < birth.getDate()
        )
    ) {
        age--;
    }

    return age >= 0 ? age : '';
}

function fillProfileForm(profile) {
    profileFields.forEach(([key]) => {
        const field = profileForm.elements.namedItem(key);

        if (field) field.value = profile[key] || '';
    });

    if ($('profileAge') && profile.dateOfBirth) {
        $('profileAge').value = calculateAge(profile.dateOfBirth);
    }
}

function renderProfile() {
    const container = $('patientPersonalInfo');
    if (!container) return;

    const profile = loadProfile();

    container.replaceChildren();

    const hasInformation = profileFields.some(([key]) =>
        String(profile[key] || '').trim()
    );

    if (!hasInformation) {
        const empty = createElement(
            'div',
            'empty-message',
            'Personal information has not been added yet.'
        );

        container.append(empty);
        return;
    }

    const grid = createElement('div', 'profile-grid');

    profileFields.forEach(([key, label]) => {
        const value = String(profile[key] || '').trim();

        if (!value) return;

        const item = createElement('div', 'profile-item');

        const heading = createElement(
            'strong',
            'd-block small text-muted',
            label
        );

        const text = createElement('div', '', value);
        text.style.whiteSpace = 'pre-wrap';

        item.append(heading, text);
        grid.append(item);
    });

    container.append(grid);
}

if (profileForm) {
    profileForm.addEventListener('submit', event => {
        event.preventDefault();

        const profile = {};

        profileFields.forEach(([key]) => {
            const field = profileForm.elements.namedItem(key);
            profile[key] = field ? field.value.trim() : '';
        });

        if (profile.dateOfBirth) {
            profile.age = String(calculateAge(profile.dateOfBirth));
        }

        try {
            saveProfile(profile);
            renderProfile();

            profileForm.hidden = true;

            if ($('toggleProfileForm')) {
                $('toggleProfileForm').textContent =
                    'Edit / Add Personal Information';
            }

            say('Personal information saved successfully.', 'success');

        } catch (error) {
            console.error(error);
            say('Unable to save personal information: ' + error.message, 'danger');
        }
    });

    $('toggleProfileForm')?.addEventListener('click', () => {
        if (profileForm.hidden) {
            fillProfileForm(loadProfile());
            profileForm.hidden = false;
            $('toggleProfileForm').textContent = 'Close Edit Form';
        } else {
            profileForm.hidden = true;
            $('toggleProfileForm').textContent =
                'Edit / Add Personal Information';
        }
    });

    $('cancelProfileEdit')?.addEventListener('click', () => {
        profileForm.hidden = true;
        $('toggleProfileForm').textContent =
            'Edit / Add Personal Information';
    });

    profileForm.elements.namedItem('dateOfBirth')
        ?.addEventListener('change', event => {
            if ($('profileAge')) {
                $('profileAge').value = calculateAge(event.target.value);
            }
        });
}

// =====================================
// MEDICAL RECORDS
// =====================================

function loadMedicalStorage() {
    return readLocalStorage(MEDICAL_KEY);
}

function saveMedicalStorage() {
    saveLocalStorage(MEDICAL_KEY, medicalRecords);
}

function resetMedicalForm() {
    $('medicalRecordForm')?.reset();

    if ($('medicalRecordId')) $('medicalRecordId').value = '';
    if ($('medicalDate')) $('medicalDate').value = getTodayString();
    if ($('medicalCurrentFile')) $('medicalCurrentFile').textContent = '';
}

function renderMedicalRecords() {
    const container = $('medicalRecordsList');
    if (!container) return;

    container.replaceChildren();

    const filtered = medicalRecords.filter(record =>
        recordMatchesDate(record.date)
    );

    if (!filtered.length) {
        container.append(createElement(
            'div',
            'empty-message',
            'No medical records for the selected date.'
        ));
        return;
    }

    filtered.sort((a, b) =>
        String(b.date || '').localeCompare(String(a.date || ''))
    );

    filtered.forEach(record => {
        const card = createElement('div', 'record-card');

        const title = createElement(
            'strong',
            'record-value',
            record.title
        );

        const date = createElement(
            'div',
            'record-date',
            'Date: ' + formatDate(record.date)
        );

        const details = createElement(
            'div',
            'small mt-2',
            record.details || 'No additional details.'
        );

        details.style.whiteSpace = 'pre-wrap';

        card.append(title, date, details);

        if (record.attachment?.id) {
            const fileLine = createElement('div', 'small mt-2');

            const fileName = createElement(
                'span',
                '',
                'Attachment: ' + record.attachment.name
            );

            const openButton = createElement(
                'button',
                'btn btn-outline-primary btn-sm ms-2 no-print',
                'Open File'
            );

            openButton.type = 'button';
            openButton.addEventListener(
                'click',
                () => openAttachment(record.attachment.id)
            );

            fileLine.append(fileName, openButton);
            card.append(fileLine);
        }

        const actions = createElement('div', 'record-actions no-print');

        const editButton = createElement(
            'button',
            'btn btn-outline-success btn-sm',
            'Edit'
        );

        editButton.type = 'button';
        editButton.addEventListener(
            'click',
            () => editMedicalRecord(record.id)
        );

        const deleteButton = createElement(
            'button',
            'btn btn-outline-danger btn-sm',
            'Delete'
        );

        deleteButton.type = 'button';
        deleteButton.addEventListener(
            'click',
            () => deleteMedicalRecord(record.id)
        );

        actions.append(editButton, deleteButton);
        card.append(actions);
        container.append(card);
    });
}

async function saveMedicalRecord(event) {
    event.preventDefault();

    const id = $('medicalRecordId').value;
    const title = $('medicalTitle').value.trim();
    const date = $('medicalDate').value;
    const details = $('medicalDetails').value.trim();
    const file = $('medicalFile').files[0];

    if (!title || !date) {
        alert('Please enter the record title and date.');
        return;
    }

    if (!validateUpload(file)) return;

    try {
        const existing = medicalRecords.find(record => record.id === id);
        let attachment = existing?.attachment || null;

        if (file) {
            const newAttachment = await saveAttachment(file);

            if (attachment?.id) {
                await deleteAttachment(attachment.id);
            }

            attachment = newAttachment;
        }

        const record = {
            id: id || makeId(),
            title,
            date,
            details,
            attachment,
            updatedAt: new Date().toISOString()
        };

        if (existing) {
            medicalRecords = medicalRecords.map(item =>
                item.id === id ? record : item
            );
        } else {
            record.createdAt = new Date().toISOString();
            medicalRecords.unshift(record);
        }

        saveMedicalStorage();
        resetMedicalForm();
        renderMedicalRecords();
        say('Medical record saved successfully.', 'success');

    } catch (error) {
        console.error(error);
        say('Unable to save medical record: ' + error.message, 'danger');
    }
}

function editMedicalRecord(id) {
    const record = medicalRecords.find(item => item.id === id);
    if (!record) return;

    $('medicalRecordId').value = record.id;
    $('medicalTitle').value = record.title || '';
    $('medicalDate').value = record.date || '';
    $('medicalDetails').value = record.details || '';
    $('medicalFile').value = '';

    $('medicalCurrentFile').textContent = record.attachment
        ? 'Current file: ' + record.attachment.name +
          ' (Choose a new file only if you want to replace it.)'
        : 'No attachment uploaded.';

    const details = $('medicalRecordsSection')?.querySelector('details');
    if (details) details.open = true;

    $('medicalTitle').scrollIntoView({
        behavior: 'smooth',
        block: 'center'
    });
}

async function deleteMedicalRecord(id) {
    const record = medicalRecords.find(item => item.id === id);
    if (!record) return;

    if (!confirm('Delete this medical record permanently?')) return;

    try {
        if (record.attachment?.id) {
            await deleteAttachment(record.attachment.id);
        }

        medicalRecords = medicalRecords.filter(item => item.id !== id);
        saveMedicalStorage();
        renderMedicalRecords();
        say('Medical record deleted.', 'success');

    } catch (error) {
        console.error(error);
        say('Unable to delete medical record: ' + error.message, 'danger');
    }
}

$('medicalRecordForm')?.addEventListener('submit', saveMedicalRecord);
$('cancelMedicalEdit')?.addEventListener('click', resetMedicalForm);

// =====================================
// LABORATORY RECORDS
// =====================================

function loadLaboratoryStorage() {
    return readLocalStorage(LAB_KEY);
}

function saveLaboratoryStorage() {
    saveLocalStorage(LAB_KEY, laboratoryRecords);
}

function resetLabForm() {
    $('laboratoryForm')?.reset();

    if ($('laboratoryRecordId')) $('laboratoryRecordId').value = '';
    if ($('labDate')) $('labDate').value = getTodayString();
    if ($('labCurrentFile')) $('labCurrentFile').textContent = '';
}

function renderLaboratoryRecords() {
    const container = $('laboratoryRecords');
    if (!container) return;

    container.replaceChildren();

    const filtered = laboratoryRecords.filter(record =>
        recordMatchesDate(record.date)
    );

    if (!filtered.length) {
        container.append(createElement(
            'div',
            'empty-message',
            'No laboratory results for the selected date.'
        ));
        return;
    }

    filtered.sort((a, b) =>
        String(b.date || '').localeCompare(String(a.date || ''))
    );

    filtered.forEach(record => {
        const card = createElement('div', 'record-card');

        const title = createElement(
            'strong',
            'record-value',
            record.testName
        );

        const result = createElement(
            'div',
            'mt-1',
            `Result: ${record.result} ${record.unit || ''}`.trim()
        );

        const reference = createElement(
            'div',
            'small',
            'Reference Range: ' + (record.reference || 'Not specified')
        );

        const date = createElement(
            'div',
            'record-date',
            'Test Date: ' + formatDate(record.date)
        );

        const notes = createElement('div', 'small mt-1', record.notes || '');
        notes.style.whiteSpace = 'pre-wrap';

        card.append(title, result, reference, date);
        if (record.notes) card.append(notes);

        if (record.attachment?.id) {
            const fileLine = createElement('div', 'small mt-2');

            const fileName = createElement(
                'span',
                '',
                'Attachment: ' + record.attachment.name
            );

            const openButton = createElement(
                'button',
                'btn btn-outline-primary btn-sm ms-2 no-print',
                'Open File'
            );

            openButton.type = 'button';
            openButton.addEventListener(
                'click',
                () => openAttachment(record.attachment.id)
            );

            fileLine.append(fileName, openButton);
            card.append(fileLine);
        }

        const actions = createElement('div', 'record-actions no-print');

        const editButton = createElement(
            'button',
            'btn btn-outline-success btn-sm',
            'Edit'
        );

        editButton.type = 'button';
        editButton.addEventListener(
            'click',
            () => editLaboratoryRecord(record.id)
        );

        const deleteButton = createElement(
            'button',
            'btn btn-outline-danger btn-sm',
            'Delete'
        );

        deleteButton.type = 'button';
        deleteButton.addEventListener(
            'click',
            () => deleteLaboratoryRecord(record.id)
        );

        actions.append(editButton, deleteButton);
        card.append(actions);
        container.append(card);
    });
}

async function saveLaboratoryRecord(event) {
    event.preventDefault();

    const id = $('laboratoryRecordId').value;
    const testName = $('labTestName').value.trim();
    const date = $('labDate').value;
    const result = $('labResult').value.trim();
    const unit = $('labUnit').value.trim();
    const reference = $('labReference').value.trim();
    const notes = $('labNotes').value.trim();
    const file = $('labFile').files[0];

    if (!testName || !date || !result) {
        alert('Please enter the test name, date, and result.');
        return;
    }

    if (!validateUpload(file)) return;

    try {
        const existing = laboratoryRecords.find(record => record.id === id);
        let attachment = existing?.attachment || null;

        if (file) {
            const newAttachment = await saveAttachment(file);

            if (attachment?.id) {
                await deleteAttachment(attachment.id);
            }

            attachment = newAttachment;
        }

        const record = {
            id: id || makeId(),
            testName,
            date,
            result,
            unit,
            reference,
            notes,
            attachment,
            updatedAt: new Date().toISOString()
        };

        if (existing) {
            laboratoryRecords = laboratoryRecords.map(item =>
                item.id === id ? record : item
            );
        } else {
            record.createdAt = new Date().toISOString();
            laboratoryRecords.unshift(record);
        }

        saveLaboratoryStorage();
        resetLabForm();
        renderLaboratoryRecords();
        say('Laboratory result saved successfully.', 'success');

    } catch (error) {
        console.error(error);
        say('Unable to save laboratory result: ' + error.message, 'danger');
    }
}

function editLaboratoryRecord(id) {
    const record = laboratoryRecords.find(item => item.id === id);
    if (!record) return;

    $('laboratoryRecordId').value = record.id;
    $('labTestName').value = record.testName || '';
    $('labDate').value = record.date || '';
    $('labResult').value = record.result || '';
    $('labUnit').value = record.unit || '';
    $('labReference').value = record.reference || '';
    $('labNotes').value = record.notes || '';
    $('labFile').value = '';

    $('labCurrentFile').textContent = record.attachment
        ? 'Current file: ' + record.attachment.name +
          ' (Choose a new file only if you want to replace it.)'
        : 'No attachment uploaded.';

    const details = $('laboratorySection')?.querySelector('details');
    if (details) details.open = true;

    $('labTestName').scrollIntoView({
        behavior: 'smooth',
        block: 'center'
    });
}

async function deleteLaboratoryRecord(id) {
    const record = laboratoryRecords.find(item => item.id === id);
    if (!record) return;

    if (!confirm('Delete this laboratory result permanently?')) return;

    try {
        if (record.attachment?.id) {
            await deleteAttachment(record.attachment.id);
        }

        laboratoryRecords = laboratoryRecords.filter(item => item.id !== id);
        saveLaboratoryStorage();
        renderLaboratoryRecords();
        say('Laboratory result deleted.', 'success');

    } catch (error) {
        console.error(error);
        say('Unable to delete laboratory result: ' + error.message, 'danger');
    }
}

$('laboratoryForm')?.addEventListener('submit', saveLaboratoryRecord);
$('cancelLabEdit')?.addEventListener('click', resetLabForm);

// =====================================
// EXISTING HEALTH TOOLS RECORDS
// =====================================

function getLocalHealthRecords() {
    const records = [];

    readLocalStorage('lwh_all_health_records').forEach((record, index) => {
        records.push({
            source: 'Health Tools',
            storageKey: 'lwh_all_health_records',
            storageIndex: index,
            id: record.id,
            type: record.type || 'Other',
            value: record.value ?? '',
            unit: record.unit || '',
            date: record.recordedAt || record.date || '',
            notes: record.notes || '',
            original: record
        });
    });

    readLocalStorage('hopeBPRecords').forEach((record, index) => {
        records.push({
            source: 'Blood Pressure Tracker',
            storageKey: 'hopeBPRecords',
            storageIndex: index,
            type: 'Blood Pressure',
            value: `${record.systolic ?? ''}/${record.diastolic ?? ''}`,
            unit: 'mmHg',
            date: record.date || '',
            notes: record.pulse != null ? `Pulse: ${record.pulse} bpm` : '',
            original: record
        });
    });

    readLocalStorage('hopeGlucoseRecords').forEach((record, index) => {
        records.push({
            source: 'Blood Glucose Tracker',
            storageKey: 'hopeGlucoseRecords',
            storageIndex: index,
            type: 'Blood Glucose',
            value: record.value ?? '',
            unit: 'mg/dL',
            date: record.date || '',
            notes: record.timing ? `Timing: ${record.timing}` : '',
            original: record
        });
    });

    readLocalStorage('hopeFluidRecords').forEach((record, index) => {
        records.push({
            source: 'Fluid Intake Tracker',
            storageKey: 'hopeFluidRecords',
            storageIndex: index,
            type: 'Fluid Intake',
            value: record.amount ?? '',
            unit: 'mL',
            date: record.date || '',
            notes: record.type ? `Drink: ${record.type}` : '',
            original: record
        });
    });

    fluidIntakeRecords.forEach(record => {
        records.push({
            source: 'Meal Planner',
            storageKey: MEAL_PLANNER_KEYS.fluids,
            id: record.id,
            type: 'Fluid Intake',
            value: record.amount ?? '',
            unit: 'mL',
            date: record.date || '',
            time: record.time || '',
            notes: record.type ? `Drink: ${record.type}` : '',
            original: record
        });
    });

    const oldNotes = localStorage.getItem('hopeHealthNotes') || '';

    if (oldNotes.trim()) {
        records.push({
            source: 'Saved Health Notes',
            storageKey: 'hopeHealthNotes',
            storageIndex: 0,
            type: 'Health Notes',
            value: oldNotes,
            unit: '',
            date: '',
            notes: '',
            original: oldNotes
        });
    }

    const uniqueRecords = [];
    const seen = new Set();

    records.forEach(record => {
        const key = [
            record.type,
            String(record.value),
            String(record.date),
            String(record.time || ''),
            String(record.notes)
        ].join('|');

        if (!seen.has(key)) {
            seen.add(key);
            uniqueRecords.push(record);
        }
    });

    return uniqueRecords;
}

function normalizeType(type) {
    const value = String(type || '').toLowerCase();

    if (value.includes('blood pressure') || value === 'bp') return 'bp';
    if (value.includes('glucose') || value.includes('blood sugar')) return 'glucose';
    if (value.includes('weight') || value.includes('bmi')) return 'weight';
    if (value.includes('fluid')) return 'fluid';
    if (value.includes('laboratory') || value.includes('lab')) return 'lab';
    if (value.includes('temperature')) return 'temperature';
    if (value.includes('note') || value.includes('symptom')) return 'notes';

    return 'other';
}

function editLocalRecord(record) {
    const newValue = prompt('Edit record value:', String(record.value ?? ''));
    if (newValue === null) return;

    const newNotes = prompt('Edit notes:', String(record.notes ?? ''));
    if (newNotes === null) return;

    const key = record.storageKey;

    if (key === 'hopeHealthNotes') {
        localStorage.setItem(key, newValue);
    } else {
        const data = readLocalStorage(key);

        const index = record.id
            ? data.findIndex(item => item.id === record.id)
            : record.storageIndex;

        const original = data[index];
        if (!original) return;

        if (key === 'hopeBPRecords') {
            const parts = newValue.split('/');
            original.systolic = Number(parts[0]);
            original.diastolic = Number(parts[1]);

            const pulseMatch = newNotes.match(/(\d+(?:\.\d+)?)\s*bpm/i);
            if (pulseMatch) original.pulse = Number(pulseMatch[1]);

        } else if (key === 'hopeGlucoseRecords') {
            original.value = newValue;
            original.timing = newNotes;

        } else if (key === 'hopeFluidRecords') {
            original.amount = Number(newValue);
            original.type = newNotes;

        } else if (key === 'lwh_all_health_records') {
            original.value = newValue;
            original.notes = newNotes;
        }

        saveLocalStorage(key, data);
    }

    refreshLocalData();
    say('Record updated.', 'success');
}

function deleteLocalRecord(record) {
    if (!confirm('Delete this health record?')) return;

    const key = record.storageKey;

    if (key === 'hopeHealthNotes') {
        localStorage.removeItem(key);
    } else {
        const data = readLocalStorage(key);

        const index = record.id
            ? data.findIndex(item => item.id === record.id)
            : record.storageIndex;

        if (index >= 0) {
            data.splice(index, 1);
            saveLocalStorage(key, data);
        }
    }

    refreshLocalData();
    say('Record deleted.', 'success');
}

// =====================================
// MEAL PLANNER EDIT / DELETE HELPERS
// =====================================

function updateMealPlannerRecord(key, id, changes) {
    const data = readLocalStorage(key);
    const index = data.findIndex(item => String(item.id) === String(id));

    if (index < 0) return false;

    data[index] = {
        ...data[index],
        ...changes,
        updatedAt: new Date().toISOString()
    };

    saveLocalStorage(key, data);

    window.dispatchEvent(new CustomEvent('lifeWithHope:mealPlannerUpdated', {
        detail: { key }
    }));

    loadMealPlannerData();
    refreshLocalData();

    return true;
}

function deleteMealPlannerRecord(key, id) {
    const data = readLocalStorage(key);
    const updated = data.filter(item => String(item.id) !== String(id));

    if (updated.length === data.length) return false;

    saveLocalStorage(key, updated);

    window.dispatchEvent(new CustomEvent('lifeWithHope:mealPlannerUpdated', {
        detail: { key }
    }));

    loadMealPlannerData();
    refreshLocalData();

    return true;
}

function editMealPlannerFood(record) {
    const newName = prompt('Edit food name:', record.name || '');
    if (newName === null) return;

    const newCategory = prompt('Edit food category:', record.category || '');
    if (newCategory === null) return;

    const newDate = prompt('Edit date (YYYY-MM-DD):', record.date || '');
    if (newDate === null) return;

    const newTime = prompt('Edit time (HH:MM):', record.time || '');
    if (newTime === null) return;

    if (!newName.trim() || !newDate.trim()) {
        alert('Food name and date are required.');
        return;
    }

    const success = updateMealPlannerRecord(
        MEAL_PLANNER_KEYS.food,
        record.id,
        {
            name: newName.trim(),
            category: newCategory.trim(),
            date: newDate.trim(),
            time: newTime.trim()
        }
    );

    if (success) say('Food intake updated.', 'success');
}

function deleteMealPlannerFood(record) {
    if (!confirm('Delete this food intake record?')) return;

    if (deleteMealPlannerRecord(MEAL_PLANNER_KEYS.food, record.id)) {
        say('Food intake deleted.', 'success');
    }
}

function editMealPlannerFluid(record) {
    const newAmount = prompt('Edit amount (mL):', record.amount ?? '');
    if (newAmount === null) return;

    const newType = prompt('Edit drink type:', record.type || '');
    if (newType === null) return;

    const newDate = prompt('Edit date (YYYY-MM-DD):', record.date || '');
    if (newDate === null) return;

    const newTime = prompt('Edit time (HH:MM):', record.time || '');
    if (newTime === null) return;

    if (newAmount.trim() === '' || Number(newAmount) <= 0 || !newDate.trim()) {
        alert('Please enter a valid amount and date.');
        return;
    }

    const success = updateMealPlannerRecord(
        MEAL_PLANNER_KEYS.fluids,
        record.id,
        {
            amount: Number(newAmount),
            type: newType.trim(),
            date: newDate.trim(),
            time: newTime.trim()
        }
    );

    if (success) say('Fluid intake updated.', 'success');
}

function deleteMealPlannerFluid(record) {
    if (!confirm('Delete this fluid intake record?')) return;

    if (deleteMealPlannerRecord(MEAL_PLANNER_KEYS.fluids, record.id)) {
        say('Fluid intake deleted.', 'success');
    }
}

// =====================================
// SUPABASE RECORDS
// =====================================

function getAllHealthRecords() {
    const accountRecords = supabaseRecords.map(record => ({
        source: 'Supabase Account',
        storageKey: 'supabase',
        id: record.id,
        type: record.entry_type,
        value: record.value,
        unit: record.unit || '',
        date: record.recorded_at,
        notes: record.notes || ''
    }));

    return [...accountRecords, ...localHealthRecords]
        .sort((a, b) => {
            return (new Date(b.date).getTime() || 0) -
                   (new Date(a.date).getTime() || 0);
        });
}

async function editSupabaseRecord(record) {
    const value = prompt('Edit record value:', String(record.value ?? ''));
    if (value === null) return;

    const notes = prompt('Edit notes:', String(record.notes ?? ''));
    if (notes === null) return;

    const { error } = await supabase
        .from('health_entries')
        .update({ value, notes })
        .eq('id', record.id)
        .eq('user_id', currentUser.id);

    if (error) {
        say('Unable to update record: ' + error.message, 'danger');
        return;
    }

    await loadDashboard();
    say('Record updated.', 'success');
}

async function deleteSupabaseRecord(record) {
    if (!confirm('Delete this account health record?')) return;

    const { error } = await supabase
        .from('health_entries')
        .delete()
        .eq('id', record.id)
        .eq('user_id', currentUser.id);

    if (error) {
        say('Unable to delete record: ' + error.message, 'danger');
        return;
    }

    await loadDashboard();
    say('Record deleted.', 'success');
}

async function loadSupabaseRecords() {
    const { data, error } = await supabase
        .from('health_entries')
        .select('id, entry_type, value, unit, recorded_at, notes')
        .eq('user_id', currentUser.id)
        .order('recorded_at', { ascending: false })
        .limit(500);

    if (error) {
        console.error('Supabase loading error:', error);
        supabaseRecords = [];

        say(
            'Supabase records could not be loaded. Local records will still be shown. ' +
            error.message,
            'warning'
        );

        return;
    }

    supabaseRecords = data || [];
}

// =====================================
// HEALTH RECORD DISPLAY
// =====================================

function showEmpty(containerId, message = 'No records available for this date.') {
    const container = $(containerId);
    if (!container) return;

    const empty = createElement('div', 'empty-message', message);
    container.replaceChildren(empty);
}

function createRecordCard(record, title, value, date, notes = '') {
    const card = createElement('div', 'record-card');

    const heading = createElement('strong', 'text-success', title);
    const valueElement = createElement(
        'div',
        'record-value',
        value || 'No value'
    );

    const dateElement = createElement(
        'div',
        'record-date',
        formatDate(date, record?.time || '')
    );

    card.append(heading, valueElement, dateElement);

    if (notes) {
        const noteElement = createElement('div', 'small mt-1', notes);
        noteElement.style.whiteSpace = 'pre-wrap';
        card.append(noteElement);
    }

    if (record?.source) {
        card.append(createElement(
            'div',
            'small text-muted',
            'Source: ' + record.source
        ));
    }

    const actions = createElement('div', 'record-actions no-print');

    if (record?.storageKey === 'supabase') {
        const edit = createElement(
            'button',
            'btn btn-outline-success btn-sm',
            'Edit'
        );

        edit.type = 'button';
        edit.addEventListener('click', () => editSupabaseRecord(record));

        const del = createElement(
            'button',
            'btn btn-outline-danger btn-sm',
            'Delete'
        );

        del.type = 'button';
        del.addEventListener('click', () => deleteSupabaseRecord(record));

        actions.append(edit, del);
        card.append(actions);

    } else if (record?.storageKey === MEAL_PLANNER_KEYS.fluids) {
        const edit = createElement(
            'button',
            'btn btn-outline-success btn-sm',
            'Edit'
        );

        edit.type = 'button';
        edit.addEventListener(
            'click',
            () => editMealPlannerFluid(record.original)
        );

        const del = createElement(
            'button',
            'btn btn-outline-danger btn-sm',
            'Delete'
        );

        del.type = 'button';
        del.addEventListener(
            'click',
            () => deleteMealPlannerFluid(record.original)
        );

        actions.append(edit, del);
        card.append(actions);

    } else if (record?.storageKey) {
        const edit = createElement(
            'button',
            'btn btn-outline-success btn-sm',
            'Edit'
        );

        edit.type = 'button';
        edit.addEventListener('click', () => editLocalRecord(record));

        const del = createElement(
            'button',
            'btn btn-outline-danger btn-sm',
            'Delete'
        );

        del.type = 'button';
        del.addEventListener('click', () => deleteLocalRecord(record));

        actions.append(edit, del);
        card.append(actions);
    }

    return card;
}

function appendRecords(containerId, records, mapper) {
    const container = $(containerId);
    if (!container) return;

    container.replaceChildren();

    if (!records.length) {
        showEmpty(containerId);
        return;
    }

    records.forEach(record => {
        const card = mapper(record);
        if (card) container.append(card);
    });
}

function renderHealthSections() {
    const allRecords = getAllHealthRecords()
        .filter(record => recordMatchesDate(record.date));

    const recordsFor = type =>
        allRecords.filter(record => normalizeType(record.type) === type);

    appendRecords('bloodPressureRecords', recordsFor('bp'), record =>
        createRecordCard(
            record,
            'Blood Pressure',
            `${record.value} ${record.unit || 'mmHg'}`,
            record.date,
            record.notes
        )
    );

    appendRecords('bloodGlucoseRecords', recordsFor('glucose'), record =>
        createRecordCard(
            record,
            'Blood Glucose',
            `${record.value} ${record.unit || 'mg/dL'}`,
            record.date,
            record.notes
        )
    );

    appendRecords('weightRecords', recordsFor('weight'), record =>
        createRecordCard(
            record,
            record.type,
            `${record.value} ${record.unit || ''}`,
            record.date,
            record.notes
        )
    );

    appendRecords('fluidRecords', recordsFor('fluid'), record =>
        createRecordCard(
            record,
            'Fluid Intake',
            `${record.value} ${record.unit || 'mL'}`,
            record.date,
            record.notes
        )
    );

    appendRecords('healthNotesRecords', recordsFor('notes'), record =>
        createRecordCard(
            record,
            'Health Note',
            record.value,
            record.date,
            record.notes
        )
    );

    const allContainer = $('healthEntries');
    if (!allContainer) return;

    allContainer.replaceChildren();

    if (!allRecords.length) {
        showEmpty('healthEntries');
        return;
    }

    allRecords.forEach(record => {
        allContainer.append(
            createRecordCard(
                record,
                `${record.type} (${record.source})`,
                `${record.value || ''} ${record.unit || ''}`,
                record.date,
                record.notes
            )
        );
    });
}

// =====================================
// MEAL PLANNER DISPLAY
// =====================================

function createMealPlannerCard(title, date, time, details = []) {
    const card = createElement('div', 'record-card');

    const heading = createElement('strong', 'text-success', title);

    const dateLine = createElement(
        'div',
        'record-date',
        'Date & Time: ' + formatDate(date, time)
    );

    card.append(heading, dateLine);

    details.forEach(([label, value]) => {
        if (value === undefined || value === null || value === '') return;

        const line = createElement('div', 'small mt-1');
        line.style.whiteSpace = 'pre-wrap';

        const strong = createElement('strong', '', label + ': ');

        line.append(
            strong,
            document.createTextNode(String(value))
        );

        card.append(line);
    });

    return card;
}

function renderMealPlans() {
    const container = $('foodIntakeRecords');
    if (!container) return;

    container.replaceChildren();

    const filteredMeals = mealRecords.filter(meal =>
        recordMatchesDate(meal.date)
    );

    const filteredFood = foodIntakeRecords.filter(record =>
        recordMatchesDate(record.date)
    );

    if (!filteredMeals.length && !filteredFood.length) {
        showEmpty(
            'foodIntakeRecords',
            'No meal plans or food intake records found for the selected date.'
        );
        return;
    }

    filteredMeals.forEach(meal => {
        const card = createMealPlannerCard(
            meal.name || 'Untitled Recipe',
            meal.date,
            meal.time,
            [
                ['Meal', meal.meal || meal.category || 'Not assigned'],
                ['Status', meal.status || 'Planned'],
                ['Serving Size', meal.servingSize],
                ['Estimated Cost', meal.cost ? formatCurrency(meal.cost) : ''],
                ['Original Ingredients', meal.ingredients],
                ['Actual Ingredients Used', meal.actualIngredients],
                ['Additional Ingredients', meal.additionalIngredients],
                ['Cooking Notes', meal.cookingNotes],
                ['Nutrition', formatNutrition(meal.nutrition)]
            ]
        );

        const actions = createElement('div', 'record-actions no-print');

        const edit = createElement(
            'button',
            'btn btn-outline-success btn-sm',
            'Edit'
        );

        edit.type = 'button';

        edit.addEventListener('click', () => {
            const newDate = prompt(
                'Edit meal date (YYYY-MM-DD):',
                meal.date || ''
            );

            if (newDate === null) return;

            const newTime = prompt(
                'Edit meal time (HH:MM):',
                meal.time || ''
            );

            if (newTime === null) return;

            const newIngredients = prompt(
                'Edit actual ingredients:',
                meal.actualIngredients || ''
            );

            if (newIngredients === null) return;

            const newAdditional = prompt(
                'Edit additional ingredients:',
                meal.additionalIngredients || ''
            );

            if (newAdditional === null) return;

            const success = updateMealPlannerRecord(
                MEAL_PLANNER_KEYS.meals,
                meal.id,
                {
                    date: newDate,
                    time: newTime,
                    actualIngredients: newIngredients,
                    additionalIngredients: newAdditional
                }
            );

            if (success) say('Meal plan updated.', 'success');
        });

        const del = createElement(
            'button',
            'btn btn-outline-danger btn-sm',
            'Delete'
        );

        del.type = 'button';

        del.addEventListener('click', () => {
            if (!confirm('Delete this planned meal?')) return;

            if (deleteMealPlannerRecord(MEAL_PLANNER_KEYS.meals, meal.id)) {
                say('Meal plan deleted.', 'success');
            }
        });

        actions.append(edit, del);
        card.append(actions);
        container.append(card);
    });

    filteredFood.forEach(record => {
        const card = createMealPlannerCard(
            record.name || 'Food Intake',
            record.date,
            record.time,
            [
                ['Category', record.category || 'Not specified'],
                ['Record Type', 'Food Intake']
            ]
        );

        const actions = createElement('div', 'record-actions no-print');

        const edit = createElement(
            'button',
            'btn btn-outline-success btn-sm',
            'Edit'
        );

        edit.type = 'button';
        edit.addEventListener('click', () => editMealPlannerFood(record));

        const del = createElement(
            'button',
            'btn btn-outline-danger btn-sm',
            'Delete'
        );

        del.type = 'button';
        del.addEventListener('click', () => deleteMealPlannerFood(record));

        actions.append(edit, del);
        card.append(actions);
        container.append(card);
    });
}

// =====================================
// MEAL PLANNER DASHBOARD - NEW SECTIONS
// =====================================

function createDashboardSection(title, records, renderer, emptyMessage) {
    const section = createElement('section', 'mb-4');

    const heading = createElement('h4', 'h5 mb-3', title);
    section.append(heading);

    if (!records.length) {
        section.append(createElement(
            'div',
            'empty-message',
            emptyMessage || 'No records available.'
        ));

        return section;
    }

    const list = createElement('div', 'dashboard-record-list');

    records.forEach(record => {
        const card = renderer(record);
        if (card) list.append(card);
    });

    section.append(list);
    return section;
}

function createSimpleDataCard(title, fields) {
    const card = createElement('div', 'record-card');

    card.append(createElement('strong', 'text-success', title));

    fields.forEach(([label, value]) => {
        if (value === undefined || value === null || value === '') return;

        const line = createElement('div', 'small mt-1');
        line.style.whiteSpace = 'pre-wrap';

        line.append(
            createElement('strong', '', label + ': '),
            document.createTextNode(String(value))
        );

        card.append(line);
    });

    return card;
}

function renderMealPlannerDashboard() {
    const container = $('mealPlannerDashboard');

    if (!container) return;

    container.replaceChildren();

    const filteredMeals = mealRecords.filter(item =>
        recordMatchesDate(item.date)
    );

    const filteredFood = foodIntakeRecords.filter(item =>
        recordMatchesDate(item.date)
    );

    const filteredFluids = fluidIntakeRecords.filter(item =>
        recordMatchesDate(item.date)
    );

    // Overview totals
    const overview = createElement('div', 'row g-3 mb-4');

    const overviewItems = [
        ['Planned Meals', filteredMeals.length],
        ['Food Intake Entries', filteredFood.length],
        ['Fluid Entries', filteredFluids.length],
        ['Grocery Items', groceryRecords.length]
    ];

    overviewItems.forEach(([label, value]) => {
        const column = createElement('div', 'col-6 col-md-3');
        const card = createElement('div', 'card h-100 shadow-sm');
        const body = createElement('div', 'card-body');

        body.append(
            createElement('div', 'small text-muted', label),
            createElement('div', 'h3 mb-0', value)
        );

        card.append(body);
        column.append(card);
        overview.append(column);
    });

    container.append(overview);

    // Planned Meals
    container.append(createDashboardSection(
        'Planned Meals',
        filteredMeals,
        meal => createSimpleDataCard(
            meal.name || 'Untitled Meal',
            [
                ['Date', formatDate(meal.date)],
                ['Time', meal.time],
                ['Meal Category', meal.meal || meal.category],
                ['Serving Size', meal.servingSize],
                ['Status', meal.status || 'Planned'],
                ['Estimated Cost', meal.cost ? formatCurrency(meal.cost) : ''],
                ['Nutrition', formatNutrition(meal.nutrition)]
            ]
        ),
        'No planned meals found for the selected date.'
    ));

    // Food Intake
    container.append(createDashboardSection(
        'Food Intake Log',
        filteredFood,
        item => createSimpleDataCard(
            item.name || 'Food Entry',
            [
                ['Date', formatDate(item.date)],
                ['Time', item.time],
                ['Category', item.category]
            ]
        ),
        'No food intake entries found for the selected date.'
    ));

    // Fluid Intake
    const fluidTotal = filteredFluids.reduce(
        (total, item) => total + (Number(item.amount) || 0),
        0
    );

    const fluidSection = createElement('section', 'mb-4');

    fluidSection.append(
        createElement('h4', 'h5 mb-3', 'Fluid Intake Log'),
        createElement(
            'div',
            'alert alert-info',
            `Total recorded fluid intake: ${fluidTotal.toLocaleString()} mL`
        )
    );

    if (filteredFluids.length) {
        filteredFluids.forEach(item => {
            fluidSection.append(createSimpleDataCard(
                item.type || 'Fluid Entry',
                [
                    ['Date', formatDate(item.date)],
                    ['Time', item.time],
                    ['Amount', `${item.amount ?? 0} mL`]
                ]
            ));
        });
    } else {
        fluidSection.append(createElement(
            'div',
            'empty-message',
            'No fluid intake entries found for the selected date.'
        ));
    }

    container.append(fluidSection);

    // Nutrition Summary
    const nutritionTotals = {
        calories: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
        sodium: 0,
        potassium: 0,
        phosphorus: 0,
        fiber: 0
    };

    const nutritionLabels = {
        calories: 'Calories',
        protein: 'Protein',
        carbs: 'Carbohydrates',
        fat: 'Fat',
        sodium: 'Sodium',
        potassium: 'Potassium',
        phosphorus: 'Phosphorus',
        fiber: 'Fiber'
    };

    let hasNutrition = false;

    filteredMeals.forEach(meal => {
        const nutrition = meal.nutrition;

        if (!nutrition || typeof nutrition !== 'object') return;

        Object.keys(nutritionTotals).forEach(key => {
            const value = Number(nutrition[key]);

            if (Number.isFinite(value)) {
                nutritionTotals[key] += value;
                hasNutrition = true;
            }
        });
    });

    const nutritionSection = createElement('section', 'mb-4');

    nutritionSection.append(
        createElement('h4', 'h5 mb-3', 'Nutrition Summary')
    );

    if (hasNutrition) {
        const table = createElement('div', 'table-responsive');
        const tableElement = createElement('table', 'table table-bordered table-sm');

        const tbody = document.createElement('tbody');

        Object.entries(nutritionLabels).forEach(([key, label]) => {
            const row = document.createElement('tr');

            row.append(
                createElement('th', '', label),
                createElement(
                    'td',
                    '',
                    nutritionTotals[key].toLocaleString()
                )
            );

            tbody.append(row);
        });

        tableElement.append(tbody);
        table.append(tableElement);
        nutritionSection.append(table);

        nutritionSection.append(createElement(
            'p',
            'small text-muted',
            'Totals are calculated from the nutrition values saved in planned meals. Missing values are not included.'
        ));
    } else {
        nutritionSection.append(createElement(
            'div',
            'empty-message',
            'No nutrition information is available for the selected date.'
        ));
    }

    container.append(nutritionSection);

    // Grocery List
    container.append(createDashboardSection(
        'Grocery List',
        groceryRecords,
        item => createSimpleDataCard(
            item.name || item.item || item.ingredient || 'Grocery Item',
            [
                ['Quantity', item.quantity],
                ['Unit', item.unit],
                ['Category', item.category],
                ['Status', item.status || (item.completed ? 'Completed' : '')],
                ['Notes', item.notes]
            ]
        ),
        'No grocery items have been added.'
    ));

    // Inventory
    container.append(createDashboardSection(
        'Ingredient Inventory',
        inventoryRecords,
        item => createSimpleDataCard(
            item.name || item.item || item.ingredient || 'Inventory Item',
            [
                ['Quantity', item.quantity],
                ['Unit', item.unit],
                ['Category', item.category],
                ['Expiration Date', item.expirationDate || item.expiryDate],
                ['Notes', item.notes]
            ]
        ),
        'No inventory items have been added.'
    ));

    // Favorite meals
    const favoriteMeals = recipeRecords.filter(item => item.favorite);

    container.append(createDashboardSection(
        'Favorite Meals',
        favoriteMeals,
        item => createSimpleDataCard(
            item.name || item.title || 'Favorite Recipe',
            [
                ['Category', item.category],
                ['Serving Size', item.servingSize],
                ['Ingredients', item.ingredients],
                ['Nutrition', formatNutrition(item.nutrition)]
            ]
        ),
        'No favorite meals have been saved in the recipe library.'
    ));

    // Meal Templates
    container.append(createDashboardSection(
        'Meal Templates',
        templateRecords,
        item => createSimpleDataCard(
            item.name || item.title || 'Meal Template',
            [
                ['Category', item.category],
                ['Meal', item.meal],
                ['Serving Size', item.servingSize],
                ['Ingredients', item.ingredients],
                ['Notes', item.notes]
            ]
        ),
        'No meal templates have been saved.'
    ));

    // Substitution Notes
    container.append(createDashboardSection(
        'Food Substitution Notes',
        substitutionRecords,
        item => createSimpleDataCard(
            item.name || item.original || item.food || 'Food Substitution',
            [
                ['Original Food', item.original || item.originalFood],
                ['Substitute', item.substitute || item.replacement],
                ['Reason', item.reason],
                ['Notes', item.notes],
                ['Date', item.date ? formatDate(item.date) : '']
            ]
        ),
        'No food substitution notes have been saved.'
    ));

    // Reminders
    container.append(createDashboardSection(
        'Meal Reminders',
        reminderRecords,
        item => createSimpleDataCard(
            item.title || item.name || item.message || 'Meal Reminder',
            [
                ['Date', item.date ? formatDate(item.date) : ''],
                ['Time', item.time],
                ['Reminder', item.message],
                ['Status', item.status]
            ]
        ),
        'No meal reminders have been saved.'
    ));

    // Budget
    const budgetSection = createElement('section', 'mb-4');

    budgetSection.append(
        createElement('h4', 'h5 mb-3', 'Weekly Meal Budget'),
        createSimpleDataCard(
            'Budget Information',
            [
                ['Weekly Budget', formatCurrency(weeklyBudget)]
            ]
        )
    );

    container.append(budgetSection);

    // Meal History
    const historyMeals = mealRecords
        .filter(item =>
            String(item.status || '').toLowerCase() === 'completed'
        )
        .sort((a, b) =>
            String(b.date || '').localeCompare(String(a.date || ''))
        );

    container.append(createDashboardSection(
        'Completed Meal History',
        historyMeals,
        item => createSimpleDataCard(
            item.name || 'Completed Meal',
            [
                ['Date', formatDate(item.date)],
                ['Time', item.time],
                ['Meal', item.meal || item.category],
                ['Serving Size', item.servingSize],
                ['Actual Ingredients', item.actualIngredients],
                ['Nutrition', formatNutrition(item.nutrition)]
            ]
        ),
        'No completed meals found.'
    ));

    // Meal Plan Report
    const reportSection = createElement('section', 'mb-4');

    reportSection.append(
        createElement('h4', 'h5 mb-3', "Meal Planner Report"),
        createElement(
            'p',
            'small text-muted',
            'This report summarizes the meal planning and intake information saved in this browser. It is not a medical prescription or a substitute for advice from a registered dietitian or healthcare professional.'
        )
    );

    const reportButton = createElement(
        'button',
        'btn btn-outline-primary btn-sm no-print',
        'Print Meal Planner Report'
    );

    reportButton.type = 'button';

    reportButton.addEventListener('click', () => {
        const printArea = $('mealPlannerDashboard');

        if (!printArea) return;

        window.print();
    });

    reportSection.append(reportButton);
    container.append(reportSection);
}

// =====================================
// ACCOUNT SETTINGS
// =====================================

function showAccountMessage(message, isError = false) {
    const element = $('accountSettingsMessage');
    if (!element) return;

    element.textContent = message;
    element.className =
        `small mt-3 ${isError ? 'text-danger' : 'text-success'}`;
}

$('changeEmailForm')?.addEventListener('submit', async event => {
    event.preventDefault();

    const newEmail = $('newEmail').value.trim();

    if (!newEmail) {
        showAccountMessage('Please enter a new email address.', true);
        return;
    }

    const { error } = await supabase.auth.updateUser({
        email: newEmail
    });

    if (error) {
        showAccountMessage(error.message, true);
        return;
    }

    showAccountMessage(
        'Email update requested. Check your inbox for confirmation.'
    );

    $('newEmail').value = '';
});

$('changePasswordForm')?.addEventListener('submit', async event => {
    event.preventDefault();

    const password = $('newPassword').value;
    const confirmPassword = $('confirmPassword').value;

    if (password.length < 8) {
        showAccountMessage('Password must be at least 8 characters.', true);
        return;
    }

    if (password !== confirmPassword) {
        showAccountMessage('The passwords do not match.', true);
        return;
    }

    const { error } = await supabase.auth.updateUser({
        password
    });

    if (error) {
        showAccountMessage(error.message, true);
        return;
    }

    showAccountMessage('Your password has been updated successfully.');

    $('newPassword').value = '';
    $('confirmPassword').value = '';
});

// =====================================
// REFRESH LOCAL DATA
// =====================================

function refreshLocalData() {
    loadMealPlannerData();

    localHealthRecords = getLocalHealthRecords();

    renderHealthSections();
    renderMealPlans();
    renderMedicalRecords();
    renderLaboratoryRecords();
    renderMealPlannerDashboard();
}

// =====================================
// LOAD DASHBOARD
// =====================================

async function loadDashboard() {
    loadMealPlannerData();

    localHealthRecords = getLocalHealthRecords();

    medicalRecords = loadMedicalStorage();
    laboratoryRecords = loadLaboratoryStorage();

    await loadSupabaseRecords();

    renderProfile();
    applyDateFilter();
}

async function initializeDashboard() {
    try {
        const { data, error } = await supabase.auth.getUser();

        if (error || !data.user) {
            window.location.href = 'login.html';
            return;
        }

        currentUser = data.user;

        if ($('userEmail')) {
            $('userEmail').textContent = currentUser.email || '';
        }

        if ($('specificDate')) {
            $('specificDate').value = getTodayString();
        }

        if ($('medicalDate')) {
            $('medicalDate').value = getTodayString();
        }

        if ($('labDate')) {
            $('labDate').value = getTodayString();
        }

        await loadDashboard();

    } catch (error) {
        console.error('Dashboard initialization error:', error);
        say('Unable to initialize Dashboard: ' + error.message, 'danger');
    }
}

// =====================================
// MEAL PLANNER SAME-TAB AND CROSS-TAB SYNC
// =====================================

// Same-tab event. Meal Planner will dispatch this after saving data.
window.addEventListener('lifeWithHope:mealPlannerUpdated', () => {
    if (!currentUser) return;

    refreshLocalData();
});

// Cross-tab localStorage event.
window.addEventListener('storage', event => {
    if (
        event.key === null ||
        Object.values(MEAL_PLANNER_KEYS).includes(event.key)
    ) {
        if (currentUser) refreshLocalData();
    }
});

// Refresh when user returns to Dashboard tab.
document.addEventListener('visibilitychange', () => {
    if (!document.hidden && currentUser) {
        refreshLocalData();
    }
});

window.addEventListener('focus', () => {
    if (currentUser) {
        refreshLocalData();
    }
});

// =====================================
// LOGOUT AND REFRESH
// =====================================

$('logoutButton')?.addEventListener('click', async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
        say(error.message, 'danger');
    } else {
        window.location.href = 'login.html';
    }
});

$('refreshDashboard')?.addEventListener('click', async () => {
    await loadDashboard();
    say('Dashboard refreshed.', 'success');
});

// =====================================
// DATE FILTER EVENTS
// =====================================

$('dateFilter')?.addEventListener('change', () => {
    const isSpecific = $('dateFilter').value === 'specific';

    if ($('specificDateWrapper')) {
        $('specificDateWrapper').hidden = !isSpecific;
    }

    if (isSpecific && !$('specificDate').value) {
        $('specificDate').value = getTodayString();
    }

    applyDateFilter();
});

$('specificDate')?.addEventListener('change', applyDateFilter);

// =====================================
// PRINT
// =====================================

const printableSections = [
    'patientInfoSection',
    'medicalRecordsSection',
    'bloodPressureSection',
    'bloodGlucoseSection',
    'weightSection',
    'foodIntakeSection',
    'medicationSection',
    'fluidSection',
    'laboratorySection',
    'notesSection',
    'allRecordsSection',
    'mealPlannerSection'
];

function updatePrintHeader() {
    if ($('printDate')) {
        $('printDate').textContent =
            'Report generated: ' + new Date().toLocaleString('en-PH');
    }

    const mode = getSelectedDateMode();

    let range = 'Records: Today';

    if (mode === 'all') {
        range = 'Records: All available dates';
    } else if (mode === 'specific') {
        range = 'Records for: ' + $('specificDate')?.value;
    }

    if ($('printRange')) {
        $('printRange').textContent = range;
    }
}

function clearPrintClasses() {
    document.querySelectorAll('.print-hidden').forEach(section => {
        section.classList.remove('print-hidden');
    });
}

function preparePrint(selectedIds) {
    clearPrintClasses();

    printableSections.forEach(id => {
        const section = $(id);

        if (section && !selectedIds.includes(id)) {
            section.classList.add('print-hidden');
        }
    });

    selectedIds.forEach(id => {
        const details = $(id)?.querySelector('details');

        if (details) details.open = true;
    });

    updatePrintHeader();
    window.print();
}

$('printSelected')?.addEventListener('click', () => {
    const selected = Array.from(
        document.querySelectorAll('.print-check:checked')
    ).map(input => input.value);

    if (!selected.length) {
        alert('Please select at least one section to print.');
        return;
    }

    preparePrint(selected);
});

$('printEverything')?.addEventListener('click', () => {
    preparePrint(printableSections);
});

$('selectAllPrint')?.addEventListener('click', () => {
    document.querySelectorAll('.print-check').forEach(input => {
        input.checked = true;
    });
});

$('clearPrint')?.addEventListener('click', () => {
    document.querySelectorAll('.print-check').forEach(input => {
        input.checked = false;
    });
});

window.addEventListener('afterprint', clearPrintClasses);

// =====================================
// START
// =====================================

initializeDashboard();
