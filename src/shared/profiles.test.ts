import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ProfileManager, DEFAULT_PROFILE } from './profiles';

// Mock storage API
const mockStorage = {
  sync: {
    get: vi.fn(),
    set: vi.fn().mockResolvedValue(undefined)
  }
};

describe('ProfileManager', () => {
  let profileManager: ProfileManager;

  beforeEach(() => {
    profileManager = new ProfileManager();
    vi.clearAllMocks();
  });

  describe('loadProfiles', () => {
    it('should load profiles from storage', async () => {
      const storedProfiles = [
        { id: 'profile1', name: 'Profile 1', ruleIds: ['rule1'], createdAt: 123, updatedAt: 123 }
      ];
      mockStorage.sync.get.mockResolvedValue({
        profiles: storedProfiles,
        activeProfileId: 'profile1'
      });

      await profileManager.loadProfiles(mockStorage);

      expect(profileManager.getProfiles()).toHaveLength(1);
      expect(profileManager.getActiveProfile()?.id).toBe('profile1');
    });

    it('should create default profile if none exist', async () => {
      mockStorage.sync.get.mockResolvedValue({});

      await profileManager.loadProfiles(mockStorage);

      expect(profileManager.getProfiles()).toHaveLength(1);
      expect(profileManager.getProfiles()[0].name).toBe(DEFAULT_PROFILE.name);
      expect(profileManager.getActiveProfile()?.name).toBe(DEFAULT_PROFILE.name);
    });
  });

  describe('createProfile', () => {
    it('should create a new profile', async () => {
      await profileManager.loadProfiles(mockStorage); // Load default

      const newProfile = await profileManager.createProfile(
        { name: 'New Profile', ruleIds: ['rule1'] },
        mockStorage
      );

      expect(newProfile.name).toBe('New Profile');
      expect(newProfile.ruleIds).toEqual(['rule1']);
      expect(profileManager.getProfiles()).toHaveLength(2);
    });

    it('should set first profile as active', async () => {
      // Clear existing profiles
      const profiles = profileManager.getProfiles();
      for (const profile of profiles) {
        await profileManager.deleteProfile(profile.id, mockStorage);
      }

      const newProfile = await profileManager.createProfile(
        { name: 'First Profile', ruleIds: [] },
        mockStorage
      );

      expect(profileManager.getActiveProfile()?.id).toBe(newProfile.id);
    });
  });

  describe('setActiveProfile', () => {
    it('should set active profile', async () => {
      await profileManager.loadProfiles(mockStorage);

      const profile1 = await profileManager.createProfile(
        { name: 'Profile 1', ruleIds: [] },
        mockStorage
      );
      const profile2 = await profileManager.createProfile(
        { name: 'Profile 2', ruleIds: [] },
        mockStorage
      );

      const result = await profileManager.setActiveProfile(profile2.id, mockStorage);
      expect(result).toBe(true);
      expect(profileManager.getActiveProfile()?.id).toBe(profile2.id);
    });

    it('should reject invalid profile ID', async () => {
      const result = await profileManager.setActiveProfile('invalid-id', mockStorage);
      expect(result).toBe(false);
    });
  });

  describe('addRuleToProfile/removeRuleFromProfile', () => {
    it('should add and remove rules from profile', async () => {
      await profileManager.loadProfiles(mockStorage);

      const profile = await profileManager.createProfile(
        { name: 'Test Profile', ruleIds: [] },
        mockStorage
      );

      // Add rule
      await profileManager.addRuleToProfile(profile.id, 'rule1', mockStorage);
      expect(profileManager.getProfiles().find(p => p.id === profile.id)?.ruleIds).toContain('rule1');

      // Remove rule
      await profileManager.removeRuleFromProfile(profile.id, 'rule1', mockStorage);
      expect(profileManager.getProfiles().find(p => p.id === profile.id)?.ruleIds).not.toContain('rule1');
    });
  });

  describe('exportProfile', () => {
    it('should export profile to JSON', async () => {
      await profileManager.loadProfiles(mockStorage);

      const profile = await profileManager.createProfile(
        { name: 'Export Test', ruleIds: ['rule1', 'rule2'] },
        mockStorage
      );

      const exported = profileManager.exportProfile(profile.id);
      expect(exported).toBeTruthy();

      const parsed = JSON.parse(exported!);
      expect(parsed.version).toBe('1.0');
      expect(parsed.profile.name).toBe('Export Test');
      expect(parsed.profile.ruleIds).toEqual(['rule1', 'rule2']);
    });

    it('should return null for non-existent profile', () => {
      const exported = profileManager.exportProfile('non-existent');
      expect(exported).toBeNull();
    });
  });

  describe('importProfile', () => {
    it('should import profile from JSON', async () => {
      const exportData = {
        version: '1.0',
        profile: {
          id: 'imported-profile',
          name: 'Imported Profile',
          ruleIds: ['rule1']
        }
      };

      const result = profileManager.importProfile(JSON.stringify(exportData));

      expect(result.success).toBe(true);
      expect(result.profile?.name).toBe('Imported Profile');
      expect(profileManager.getProfiles()).toContain(result.profile);
    });

    it('should handle invalid JSON', () => {
      const result = profileManager.importProfile('invalid json');
      expect(result.success).toBe(false);
      expect(result.error).toContain('Failed to parse');
    });

    it('should handle invalid profile format', () => {
      const result = profileManager.importProfile(JSON.stringify({ invalid: 'format' }));
      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid profile format');
    });
  });

  describe('exportAllProfiles/importAllProfiles', () => {
    it('should export and import all profiles', async () => {
      await profileManager.loadProfiles(mockStorage);

      const profile1 = await profileManager.createProfile(
        { name: 'Profile 1', ruleIds: ['rule1'] },
        mockStorage
      );
      const profile2 = await profileManager.createProfile(
        { name: 'Profile 2', ruleIds: ['rule2'] },
        mockStorage
      );

      // Export all
      const exported = profileManager.exportAllProfiles();
      const parsed = JSON.parse(exported);
      expect(parsed.profiles).toHaveLength(3); // default + 2 created

      // Create new manager and import
      const newManager = new ProfileManager();
      const importResult = newManager.importAllProfiles(exported);

      expect(importResult.success).toBe(true);
      expect(importResult.importedCount).toBe(3);
      expect(newManager.getProfiles()).toHaveLength(3);
    });
  });

  describe('getActiveProfileRuleIds', () => {
    it('should return rule IDs for active profile', async () => {
      await profileManager.loadProfiles(mockStorage);

      const profile = await profileManager.createProfile(
        { name: 'Test Profile', ruleIds: ['rule1', 'rule2'] },
        mockStorage
      );

      await profileManager.setActiveProfile(profile.id, mockStorage);

      expect(profileManager.getActiveProfileRuleIds()).toEqual(['rule1', 'rule2']);
    });

    it('should return empty array if no active profile', () => {
      // Clear active profile
      const profiles = profileManager.getProfiles();
      for (const profile of profiles) {
        profileManager.deleteProfile(profile.id, mockStorage);
      }

      expect(profileManager.getActiveProfileRuleIds()).toEqual([]);
    });
  });
});