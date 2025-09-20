// Options page script for RequestMaster extension
import { Rule, HeaderRule, UrlParamRule, isHeaderRule, isUrlParamRule, validateRule } from '../shared/rules';

console.log('RequestMaster options page loaded');

// DOM elements
const tabs = document.querySelectorAll('.tab');
const tabContents = document.querySelectorAll('.tab-content');
const addHeaderRuleBtn = document.getElementById('add-header-rule') as HTMLButtonElement;
const addParamRuleBtn = document.getElementById('add-param-rule') as HTMLButtonElement;
const headerRulesList = document.getElementById('header-rules-list') as HTMLDivElement;
const paramRulesList = document.getElementById('param-rules-list') as HTMLDivElement;
const ruleModal = document.getElementById('rule-modal') as HTMLDivElement;
const modalTitle = document.getElementById('modal-title') as HTMLHeadingElement;
const ruleForm = document.getElementById('rule-form') as HTMLFormElement;
const modalClose = document.getElementById('modal-close') as HTMLSpanElement;
const cancelRuleBtn = document.getElementById('cancel-rule') as HTMLButtonElement;
const saveRuleBtn = document.getElementById('save-rule') as HTMLButtonElement;
const addHeaderOpBtn = document.getElementById('add-header-op') as HTMLButtonElement;
const addParamOpBtn = document.getElementById('add-param-op') as HTMLButtonElement;
const headerOperationsDiv = document.getElementById('header-operations') as HTMLDivElement;
const paramOperationsDiv = document.getElementById('param-operations') as HTMLDivElement;
const headerOpsList = document.getElementById('header-ops-list') as HTMLDivElement;
const paramOpsList = document.getElementById('param-ops-list') as HTMLDivElement;

// Form inputs
const ruleNameInput = document.getElementById('rule-name') as HTMLInputElement;
const ruleEnabledInput = document.getElementById('rule-enabled') as HTMLInputElement;
const rulePriorityInput = document.getElementById('rule-priority') as HTMLInputElement;
const ruleUrlFilterInput = document.getElementById('rule-url-filter') as HTMLInputElement;
const ruleRegexFilterInput = document.getElementById('rule-regex-filter') as HTMLInputElement;
const ruleResourceTypesSelect = document.getElementById('rule-resource-types') as HTMLSelectElement;
const ruleMethodsSelect = document.getElementById('rule-methods') as HTMLSelectElement;

// State
let currentRules: Rule[] = [];
let editingRuleId: string | null = null;
let currentRuleType: 'header' | 'urlParam' = 'header';

// Initialize
async function initialize() {
  await loadRules();
  setupEventListeners();
}

// Load rules from background
async function loadRules() {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'getRules' });
    if (response.success) {
      currentRules = response.rules;
      renderRules();
    } else {
      console.error('Failed to load rules:', response.error);
    }
  } catch (error) {
    console.error('Error loading rules:', error);
  }
}

// Render rules in the UI
function renderRules() {
  // Clear existing rules
  headerRulesList.innerHTML = '';
  paramRulesList.innerHTML = '';

  // Separate rules by type
  const headerRules = currentRules.filter(isHeaderRule);
  const paramRules = currentRules.filter(isUrlParamRule);

  // Render header rules
  headerRules.forEach(rule => {
    const ruleElement = createRuleElement(rule);
    headerRulesList.appendChild(ruleElement);
  });

  // Render param rules
  paramRules.forEach(rule => {
    const ruleElement = createRuleElement(rule);
    paramRulesList.appendChild(ruleElement);
  });
}

// Create rule element for display
function createRuleElement(rule: Rule): HTMLDivElement {
  const ruleDiv = document.createElement('div');
  ruleDiv.className = 'rule-item';

  const ruleInfo = document.createElement('div');
  ruleInfo.className = 'rule-info';

  const ruleName = document.createElement('div');
  ruleName.className = 'rule-name';
  ruleName.textContent = rule.id;

  const ruleDetails = document.createElement('div');
  ruleDetails.className = 'rule-details';
  ruleDetails.textContent = `Priority: ${rule.priority} | Enabled: ${rule.enabled ? 'Yes' : 'No'}`;

  if (rule.conditions.urlFilter) {
    ruleDetails.textContent += ` | URL: ${rule.conditions.urlFilter}`;
  }

  ruleInfo.appendChild(ruleName);
  ruleInfo.appendChild(ruleDetails);

  const ruleActions = document.createElement('div');
  ruleActions.className = 'rule-actions';

  const editBtn = document.createElement('button');
  editBtn.className = 'btn btn-secondary';
  editBtn.textContent = 'Edit';
  editBtn.onclick = () => editRule(rule.id);

  const toggleBtn = document.createElement('button');
  toggleBtn.className = `btn ${rule.enabled ? 'btn-danger' : 'btn-success'}`;
  toggleBtn.textContent = rule.enabled ? 'Disable' : 'Enable';
  toggleBtn.onclick = () => toggleRule(rule.id);

  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'btn btn-danger';
  deleteBtn.textContent = 'Delete';
  deleteBtn.onclick = () => deleteRule(rule.id);

  ruleActions.appendChild(editBtn);
  ruleActions.appendChild(toggleBtn);
  ruleActions.appendChild(deleteBtn);

  ruleDiv.appendChild(ruleInfo);
  ruleDiv.appendChild(ruleActions);

  return ruleDiv;
}

// Setup event listeners
function setupEventListeners() {
  // Tab switching
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const tabName = tab.getAttribute('data-tab');
      switchTab(tabName);
    });
  });

  // Add rule buttons
  addHeaderRuleBtn.addEventListener('click', () => openRuleModal('header'));
  addParamRuleBtn.addEventListener('click', () => openRuleModal('urlParam'));

  // Modal controls
  modalClose.addEventListener('click', closeRuleModal);
  cancelRuleBtn.addEventListener('click', closeRuleModal);

  // Form submission
  ruleForm.addEventListener('submit', handleRuleSubmit);

  // Add operation buttons
  addHeaderOpBtn.addEventListener('click', () => addOperation('header'));
  addParamOpBtn.addEventListener('click', () => addOperation('urlParam'));
}

// Switch tabs
function switchTab(tabName: string | null) {
  tabs.forEach(tab => {
    tab.classList.remove('active');
  });
  tabContents.forEach(content => {
    (content as HTMLElement).style.display = 'none';
  });

  if (tabName) {
    const activeTab = document.querySelector(`[data-tab="${tabName}"]`);
    const activeContent = document.getElementById(`${tabName}-tab`);

    if (activeTab) activeTab.classList.add('active');
    if (activeContent) (activeContent as HTMLElement).style.display = 'block';
  }
}

// Open rule modal
function openRuleModal(ruleType: 'header' | 'urlParam', ruleId?: string) {
  currentRuleType = ruleType;
  editingRuleId = ruleId || null;

  // Reset form
  ruleForm.reset();
  headerOpsList.innerHTML = '';
  paramOpsList.innerHTML = '';

  // Show/hide operation sections
  headerOperationsDiv.style.display = ruleType === 'header' ? 'block' : 'none';
  paramOperationsDiv.style.display = ruleType === 'urlParam' ? 'block' : 'none';

  // Set modal title
  modalTitle.textContent = editingRuleId ? 'Edit Rule' : 'Add Rule';

  // If editing, populate form
  if (editingRuleId) {
    const rule = currentRules.find(r => r.id === editingRuleId);
    if (rule) {
      populateForm(rule);
    }
  }

  ruleModal.style.display = 'block';
}

// Close rule modal
function closeRuleModal() {
  ruleModal.style.display = 'none';
  editingRuleId = null;
}

// Populate form with rule data
function populateForm(rule: Rule) {
  ruleNameInput.value = rule.id;
  ruleEnabledInput.checked = rule.enabled;
  rulePriorityInput.value = rule.priority.toString();
  ruleUrlFilterInput.value = rule.conditions.urlFilter || '';
  ruleRegexFilterInput.value = rule.conditions.regexFilter || '';

  // Set resource types
  if (rule.conditions.resourceTypes) {
    Array.from(ruleResourceTypesSelect.options).forEach(option => {
      option.selected = rule.conditions.resourceTypes!.includes(option.value as any);
    });
  }

  // Set methods
  if (rule.conditions.methods) {
    Array.from(ruleMethodsSelect.options).forEach(option => {
      option.selected = rule.conditions.methods!.includes(option.value as any);
    });
  }

  // Populate operations
  if (isHeaderRule(rule)) {
    rule.operations.forEach(op => addOperationElement('header', op));
  } else if (isUrlParamRule(rule)) {
    rule.operations.forEach(op => addOperationElement('urlParam', op));
  }
}

// Handle rule form submission
async function handleRuleSubmit(event: Event) {
  event.preventDefault();

  const ruleData = collectFormData();
  if (!ruleData) return;

  try {
    let response;
    if (editingRuleId) {
      response = await chrome.runtime.sendMessage({
        type: 'updateRule',
        payload: { ruleId: editingRuleId, rule: ruleData }
      });
    } else {
      response = await chrome.runtime.sendMessage({
        type: 'addRule',
        payload: { rule: ruleData }
      });
    }

    if (response.success) {
      await loadRules();
      closeRuleModal();
    } else {
      alert(`Error: ${response.error}`);
    }
  } catch (error) {
    console.error('Error saving rule:', error);
    alert('Failed to save rule');
  }
}

// Collect form data
function collectFormData(): Rule | null {
  const ruleId = ruleNameInput.value.trim();
  if (!ruleId) {
    alert('Rule name is required');
    return null;
  }

  const baseRule = {
    id: ruleId,
    enabled: ruleEnabledInput.checked,
    priority: parseInt(rulePriorityInput.value),
    conditions: {
      urlFilter: ruleUrlFilterInput.value.trim() || undefined,
      regexFilter: ruleRegexFilterInput.value.trim() || undefined,
      resourceTypes: Array.from(ruleResourceTypesSelect.selectedOptions).map(opt => opt.value as any),
      methods: Array.from(ruleMethodsSelect.selectedOptions).map(opt => opt.value as any)
    }
  };

  if (currentRuleType === 'header') {
    const operations = collectHeaderOperations();
    return {
      ...baseRule,
      operations,
      ruleType: 'header'
    } as HeaderRule;
  } else {
    const operations = collectParamOperations();
    return {
      ...baseRule,
      operations,
      ruleType: 'urlParam'
    } as UrlParamRule;
  }
}

// Collect header operations from form
function collectHeaderOperations() {
  const operations: any[] = [];
  const opElements = headerOpsList.querySelectorAll('.operation-item');

  opElements.forEach(element => {
    const typeSelect = element.querySelector('select[name="type"]') as HTMLSelectElement;
    const nameInput = element.querySelector('input[name="name"]') as HTMLInputElement;
    const valueInput = element.querySelector('input[name="value"]') as HTMLInputElement;

    if (nameInput.value.trim()) {
      operations.push({
        type: typeSelect.value,
        name: nameInput.value.trim(),
        value: typeSelect.value !== 'remove' ? valueInput.value : undefined
      });
    }
  });

  return operations;
}

// Collect param operations from form
function collectParamOperations() {
  const operations: any[] = [];
  const opElements = paramOpsList.querySelectorAll('.operation-item');

  opElements.forEach(element => {
    const typeSelect = element.querySelector('select[name="type"]') as HTMLSelectElement;
    const nameInput = element.querySelector('input[name="name"]') as HTMLInputElement;
    const valueInput = element.querySelector('input[name="value"]') as HTMLInputElement;

    if (nameInput.value.trim()) {
      operations.push({
        type: typeSelect.value,
        name: nameInput.value.trim(),
        value: typeSelect.value !== 'remove' ? valueInput.value : undefined
      });
    }
  });

  return operations;
}

// Add operation element to form
function addOperation(ruleType: 'header' | 'urlParam') {
  const operation = ruleType === 'header' ?
    { type: 'add', name: '', value: '' } :
    { type: 'add', name: '', value: '' };

  addOperationElement(ruleType, operation);
}

// Add operation element to DOM
function addOperationElement(ruleType: 'header' | 'urlParam', operation: any) {
  const container = ruleType === 'header' ? headerOpsList : paramOpsList;

  const opDiv = document.createElement('div');
  opDiv.className = 'operation-item form-group';
  opDiv.style.border = '1px solid #ddd';
  opDiv.style.padding = '10px';
  opDiv.style.marginBottom = '10px';
  opDiv.style.borderRadius = '4px';

  const typeSelect = document.createElement('select');
  typeSelect.name = 'type';
  typeSelect.style.marginRight = '10px';

  if (ruleType === 'header') {
    ['add', 'set', 'remove', 'append'].forEach(type => {
      const option = document.createElement('option');
      option.value = type;
      option.textContent = type.charAt(0).toUpperCase() + type.slice(1);
      if (operation.type === type) option.selected = true;
      typeSelect.appendChild(option);
    });
  } else {
    ['add', 'replace', 'remove'].forEach(type => {
      const option = document.createElement('option');
      option.value = type;
      option.textContent = type.charAt(0).toUpperCase() + type.slice(1);
      if (operation.type === type) option.selected = true;
      typeSelect.appendChild(option);
    });
  }

  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.name = 'name';
  nameInput.placeholder = 'Name';
  nameInput.value = operation.name;
  nameInput.style.marginRight = '10px';
  nameInput.required = true;

  const valueInput = document.createElement('input');
  valueInput.type = 'text';
  valueInput.name = 'value';
  valueInput.placeholder = 'Value';
  valueInput.value = operation.value || '';
  valueInput.style.marginRight = '10px';

  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className = 'btn btn-danger';
  removeBtn.textContent = 'Remove';
  removeBtn.onclick = () => opDiv.remove();

  // Hide value input for 'remove' operations
  const updateValueVisibility = () => {
    valueInput.style.display = typeSelect.value === 'remove' ? 'none' : 'inline-block';
  };

  typeSelect.addEventListener('change', updateValueVisibility);
  updateValueVisibility();

  opDiv.appendChild(typeSelect);
  opDiv.appendChild(nameInput);
  opDiv.appendChild(valueInput);
  opDiv.appendChild(removeBtn);

  container.appendChild(opDiv);
}

// Edit rule
function editRule(ruleId: string) {
  const rule = currentRules.find(r => r.id === ruleId);
  if (rule) {
    const ruleType = isHeaderRule(rule) ? 'header' : 'urlParam';
    openRuleModal(ruleType, ruleId);
  }
}

// Toggle rule
async function toggleRule(ruleId: string) {
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'toggleRule',
      payload: { ruleId }
    });

    if (response.success) {
      await loadRules();
    } else {
      alert(`Error: ${response.error}`);
    }
  } catch (error) {
    console.error('Error toggling rule:', error);
    alert('Failed to toggle rule');
  }
}

// Delete rule
async function deleteRule(ruleId: string) {
  if (!confirm('Are you sure you want to delete this rule?')) return;

  try {
    const response = await chrome.runtime.sendMessage({
      type: 'deleteRule',
      payload: { ruleId }
    });

    if (response.success) {
      await loadRules();
    } else {
      alert(`Error: ${response.error}`);
    }
  } catch (error) {
    console.error('Error deleting rule:', error);
    alert('Failed to delete rule');
  }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', initialize);