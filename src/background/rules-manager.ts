// Background service worker: Rules management and DNR updates
// Handles storage, translation, and DNR rule application

import { Rule, validateRule } from '../shared/rules';
import { translateRules, RuleRegistry, computeRuleDiff, DNRRule } from '../shared/dnr-translator';
import { ProfileManager } from '../shared/profiles';

// Storage keys
const STORAGE_KEYS = {
  RULES: 'rules',
  ACTIVE_PROFILE: 'activeProfile'
} as const;

// Message types
export interface Message {
  type: string;
  payload?: any;
}

export interface AddRuleMessage extends Message {
  type: 'addRule';
  payload: { rule: Rule };
}

export interface UpdateRuleMessage extends Message {
  type: 'updateRule';
  payload: { ruleId: string; rule: Rule };
}

export interface DeleteRuleMessage extends Message {
  type: 'deleteRule';
  payload: { ruleId: string };
}

export interface ToggleRuleMessage extends Message {
  type: 'toggleRule';
  payload: { ruleId: string };
}

export interface GetRulesMessage extends Message {
  type: 'getRules';
}

export interface RulesResponse {
  success: boolean;
  rules?: Rule[];
  error?: string;
}

// Chrome API types (simplified for our use)
interface ChromeDNR {
  updateDynamicRules: (options: { addRules?: DNRRule[]; removeRuleIds?: number[] }) => Promise<void>;
  getDynamicRules: () => Promise<DNRRule[]>;
}

interface ChromeStorage {
  sync: {
    get: (keys: string[]) => Promise<Record<string, any>>;
    set: (items: Record<string, any>) => Promise<void>;
  };
  local: {
    get: (keys: string[]) => Promise<Record<string, any>>;
    set: (items: Record<string, any>) => Promise<void>;
  };
}

// RulesManager class
export class RulesManager {
  private rules: Rule[] = [];
  private registry = new RuleRegistry();
  private profileManager = new ProfileManager();
  private dnrApi: ChromeDNR;
  private storageApi: ChromeStorage;

  constructor(dnrApi: ChromeDNR, storageApi: ChromeStorage) {
    this.dnrApi = dnrApi;
    this.storageApi = storageApi;
  }

  // Initialize: load rules and profiles from storage and apply to DNR
  async initialize(): Promise<void> {
    try {
      // Load profiles first
      await this.profileManager.loadProfiles(this.storageApi);

      // Load rules
      const stored = await this.storageApi.sync.get([STORAGE_KEYS.RULES]);
      if (stored[STORAGE_KEYS.RULES]) {
        this.rules = stored[STORAGE_KEYS.RULES] as Rule[];
      }

      // Apply active profile rules to DNR
      await this.applyActiveProfileRulesToDNR();
    } catch (error) {
      console.error('Failed to initialize:', error);
    }
  }

  // Get current rules
  getRules(): Rule[] {
    return [...this.rules];
  }

  // Add a new rule
  async addRule(rule: Rule): Promise<{ success: boolean; error?: string }> {
    // Validate rule
    const validation = validateRule(rule);
    if (!validation.valid) {
      return { success: false, error: validation.errors.join(', ') };
    }

    // Check for duplicate ID
    if (this.rules.some(r => r.id === rule.id)) {
      return { success: false, error: 'Rule with this ID already exists' };
    }

    // Add rule
    this.rules.push(rule);

    // Update storage and DNR
    await this.saveRules();
    await this.applyRulesToDNR();

    return { success: true };
  }

  // Update an existing rule
  async updateRule(ruleId: string, updatedRule: Rule): Promise<{ success: boolean; error?: string }> {
    // Validate updated rule
    const validation = validateRule(updatedRule);
    if (!validation.valid) {
      return { success: false, error: validation.errors.join(', ') };
    }

    // Find and update rule
    const index = this.rules.findIndex(r => r.id === ruleId);
    if (index === -1) {
      return { success: false, error: 'Rule not found' };
    }

    // Check ID consistency
    if (updatedRule.id !== ruleId) {
      return { success: false, error: 'Rule ID cannot be changed' };
    }

    this.rules[index] = updatedRule;

    // Update storage and DNR
    await this.saveRules();
    await this.applyRulesToDNR();

    return { success: true };
  }

  // Delete a rule
  async deleteRule(ruleId: string): Promise<{ success: boolean; error?: string }> {
    const index = this.rules.findIndex(r => r.id === ruleId);
    if (index === -1) {
      return { success: false, error: 'Rule not found' };
    }

    this.rules.splice(index, 1);

    // Update storage and DNR
    await this.saveRules();
    await this.applyRulesToDNR();

    return { success: true };
  }

  // Toggle rule enabled/disabled
  async toggleRule(ruleId: string): Promise<{ success: boolean; error?: string }> {
    const rule = this.rules.find(r => r.id === ruleId);
    if (!rule) {
      return { success: false, error: 'Rule not found' };
    }

    rule.enabled = !rule.enabled;

    // Update storage and DNR
    await this.saveRules();
    await this.applyRulesToDNR();

    return { success: true };
  }

  // Save rules to storage
  private async saveRules(): Promise<void> {
    await this.storageApi.sync.set({
      [STORAGE_KEYS.RULES]: this.rules
    });
  }

  // Apply active profile rules to DNR
  private async applyActiveProfileRulesToDNR(): Promise<void> {
    const activeProfileRuleIds = this.profileManager.getActiveProfileRuleIds();
    const activeRules = this.rules.filter(rule => activeProfileRuleIds.includes(rule.id));
    await this.applyRulesToDNR(activeRules);
  }

  // Apply specific rules to DNR
  private async applyRulesToDNR(rulesToApply: Rule[] = this.rules): Promise<void> {
    // Get current DNR rules
    const currentDnrRules = await this.dnrApi.getDynamicRules();
    const currentIds = currentDnrRules.map(r => r.id);

    // Compute new DNR rules from domain rules
    const newDnrRules = translateRules(rulesToApply);

    // Remove all current rules and add new ones
    // In a real implementation, we'd use computeRuleDiff for minimal updates
    await this.dnrApi.updateDynamicRules({
      removeRuleIds: currentIds,
      addRules: newDnrRules
    });

    // Update registry
    this.registry.clear();
    for (const rule of rulesToApply) {
      const dnrRules = translateRules([rule]);
      this.registry.addRule(rule.id, dnrRules.map(r => r.id));
    }
  }

  // Handle messages from options page
  async handleMessage(message: Message): Promise<any> {
    switch (message.type) {
      case 'getRules':
        return { success: true, rules: this.getRules() };

      case 'addRule':
        const addResult = await this.addRule((message as AddRuleMessage).payload.rule);
        if (addResult.success) {
          // Add to active profile
          const activeProfile = this.profileManager.getActiveProfile();
          if (activeProfile) {
            await this.profileManager.addRuleToProfile(activeProfile.id, (message as AddRuleMessage).payload.rule.id, this.storageApi);
          }
        }
        return addResult;

      case 'updateRule':
        const updateMsg = message as UpdateRuleMessage;
        return await this.updateRule(updateMsg.payload.ruleId, updateMsg.payload.rule);

      case 'deleteRule':
        const deleteResult = await this.deleteRule((message as DeleteRuleMessage).payload.ruleId);
        if (deleteResult.success) {
          // Remove from all profiles
          const profiles = this.profileManager.getProfiles();
          for (const profile of profiles) {
            await this.profileManager.removeRuleFromProfile(profile.id, (message as DeleteRuleMessage).payload.ruleId, this.storageApi);
          }
        }
        return deleteResult;

      case 'toggleRule':
        return await this.toggleRule((message as ToggleRuleMessage).payload.ruleId);

      // Profile messages
      case 'getProfiles':
        return { success: true, profiles: this.profileManager.getProfiles(), activeProfile: this.profileManager.getActiveProfile() };

      case 'createProfile':
        const profileData = (message as any).payload;
        const newProfile = await this.profileManager.createProfile(profileData, this.storageApi);
        return { success: true, profile: newProfile };

      case 'setActiveProfile':
        const profileId = (message as any).payload.profileId;
        const setResult = await this.profileManager.setActiveProfile(profileId, this.storageApi);
        if (setResult) {
          await this.applyActiveProfileRulesToDNR();
        }
        return { success: setResult };

      case 'exportProfile':
        const exportProfileId = (message as any).payload.profileId;
        const exportedData = this.profileManager.exportProfile(exportProfileId);
        return exportedData ? { success: true, data: exportedData } : { success: false, error: 'Profile not found' };

      case 'importProfile':
        const importData = (message as any).payload.data;
        const importResult = this.profileManager.importProfile(importData);
        return importResult;

      default:
        return { success: false, error: 'Unknown message type' };
    }
  }
}