// Profile management for RequestMaster
// Handles grouping rules by project/environment

import { Rule } from './rules';

export interface Profile {
  id: string;
  name: string;
  description?: string;
  ruleIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface ProfileMetadata {
  profiles: Profile[];
  activeProfileId: string | null;
}

// Storage keys for profiles
export const PROFILE_STORAGE_KEYS = {
  PROFILES: 'profiles',
  ACTIVE_PROFILE: 'activeProfileId'
} as const;

// Default profile
export const DEFAULT_PROFILE: Omit<Profile, 'id' | 'createdAt' | 'updatedAt'> = {
  name: 'Default',
  description: 'Default profile',
  ruleIds: []
};

// Profile manager class
export class ProfileManager {
  private profiles: Profile[] = [];
  private activeProfileId: string | null = null;

  // Load profiles from storage
  async loadProfiles(storage: any): Promise<void> {
    try {
      const stored = await storage.sync.get([PROFILE_STORAGE_KEYS.PROFILES, PROFILE_STORAGE_KEYS.ACTIVE_PROFILE]);
      if (stored[PROFILE_STORAGE_KEYS.PROFILES]) {
        this.profiles = stored[PROFILE_STORAGE_KEYS.PROFILES];
      } else {
        // Create default profile if none exist
        await this.createProfile(DEFAULT_PROFILE, storage);
      }

      if (stored[PROFILE_STORAGE_KEYS.ACTIVE_PROFILE]) {
        this.activeProfileId = stored[PROFILE_STORAGE_KEYS.ACTIVE_PROFILE];
      }
    } catch (error) {
      console.error('Failed to load profiles:', error);
    }
  }

  // Save profiles to storage
  private async saveProfiles(storage: any): Promise<void> {
    await storage.sync.set({
      [PROFILE_STORAGE_KEYS.PROFILES]: this.profiles,
      [PROFILE_STORAGE_KEYS.ACTIVE_PROFILE]: this.activeProfileId
    });
  }

  // Get all profiles
  getProfiles(): Profile[] {
    return [...this.profiles];
  }

  // Get active profile
  getActiveProfile(): Profile | null {
    return this.profiles.find(p => p.id === this.activeProfileId) || null;
  }

  // Create new profile
  async createProfile(profileData: Omit<Profile, 'id' | 'createdAt' | 'updatedAt'>, storage: any): Promise<Profile> {
    const now = Date.now();
    const profile: Profile = {
      ...profileData,
      id: `profile_${now}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: now,
      updatedAt: now
    };

    this.profiles.push(profile);

    // If this is the first profile, make it active
    if (this.profiles.length === 1) {
      this.activeProfileId = profile.id;
    }

    await this.saveProfiles(storage);
    return profile;
  }

  // Update profile
  async updateProfile(profileId: string, updates: Partial<Omit<Profile, 'id' | 'createdAt'>>, storage: any): Promise<boolean> {
    const profile = this.profiles.find(p => p.id === profileId);
    if (!profile) return false;

    Object.assign(profile, updates, { updatedAt: Date.now() });
    await this.saveProfiles(storage);
    return true;
  }

  // Delete profile
  async deleteProfile(profileId: string, storage: any): Promise<boolean> {
    const index = this.profiles.findIndex(p => p.id === profileId);
    if (index === -1) return false;

    this.profiles.splice(index, 1);

    // If deleted profile was active, activate another one
    if (this.activeProfileId === profileId) {
      this.activeProfileId = this.profiles.length > 0 ? this.profiles[0].id : null;
    }

    await this.saveProfiles(storage);
    return true;
  }

  // Set active profile
  async setActiveProfile(profileId: string, storage: any): Promise<boolean> {
    const profile = this.profiles.find(p => p.id === profileId);
    if (!profile) return false;

    this.activeProfileId = profileId;
    await this.saveProfiles(storage);
    return true;
  }

  // Add rule to profile
  async addRuleToProfile(profileId: string, ruleId: string, storage: any): Promise<boolean> {
    const profile = this.profiles.find(p => p.id === profileId);
    if (!profile) return false;

    if (!profile.ruleIds.includes(ruleId)) {
      profile.ruleIds.push(ruleId);
      profile.updatedAt = Date.now();
      await this.saveProfiles(storage);
    }
    return true;
  }

  // Remove rule from profile
  async removeRuleFromProfile(profileId: string, ruleId: string, storage: any): Promise<boolean> {
    const profile = this.profiles.find(p => p.id === profileId);
    if (!profile) return false;

    const index = profile.ruleIds.indexOf(ruleId);
    if (index !== -1) {
      profile.ruleIds.splice(index, 1);
      profile.updatedAt = Date.now();
      await this.saveProfiles(storage);
    }
    return true;
  }

  // Get rules for active profile
  getActiveProfileRuleIds(): string[] {
    const activeProfile = this.getActiveProfile();
    return activeProfile ? activeProfile.ruleIds : [];
  }

  // Export profile to JSON
  exportProfile(profileId: string): string | null {
    const profile = this.profiles.find(p => p.id === profileId);
    if (!profile) return null;

    const exportData = {
      version: '1.0',
      profile: {
        ...profile,
        // Don't export timestamps for cleaner import
        createdAt: undefined,
        updatedAt: undefined
      }
    };

    return JSON.stringify(exportData, null, 2);
  }

  // Import profile from JSON
  importProfile(jsonData: string): { success: boolean; profile?: Profile; error?: string } {
    try {
      const data = JSON.parse(jsonData);

      if (!data.version || !data.profile) {
        return { success: false, error: 'Invalid profile format' };
      }

      // Validate profile structure
      const importedProfile = data.profile;
      if (!importedProfile.id || !importedProfile.name) {
        return { success: false, error: 'Invalid profile data' };
      }

      // Check for ID conflicts
      if (this.profiles.some(p => p.id === importedProfile.id)) {
        // Generate new ID for imported profile
        importedProfile.id = `imported_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      }

      // Set timestamps
      const now = Date.now();
      importedProfile.createdAt = now;
      importedProfile.updatedAt = now;

      this.profiles.push(importedProfile);

      return { success: true, profile: importedProfile };
    } catch (error) {
      return { success: false, error: 'Failed to parse profile JSON' };
    }
  }

  // Export all profiles
  exportAllProfiles(): string {
    const exportData = {
      version: '1.0',
      profiles: this.profiles.map(p => ({
        ...p,
        createdAt: undefined,
        updatedAt: undefined
      })),
      activeProfileId: this.activeProfileId
    };

    return JSON.stringify(exportData, null, 2);
  }

  // Import all profiles
  importAllProfiles(jsonData: string): { success: boolean; importedCount?: number; error?: string } {
    try {
      const data = JSON.parse(jsonData);

      if (!data.version || !data.profiles) {
        return { success: false, error: 'Invalid profiles format' };
      }

      let importedCount = 0;
      for (const profileData of data.profiles) {
        const result = this.importProfile(JSON.stringify({ version: '1.0', profile: profileData }));
        if (result.success) {
          importedCount++;
        }
      }

      if (data.activeProfileId) {
        this.activeProfileId = data.activeProfileId;
      }

      return { success: true, importedCount };
    } catch (error) {
      return { success: false, error: 'Failed to parse profiles JSON' };
    }
  }
}