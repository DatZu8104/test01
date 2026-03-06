import { MMKV } from "react-native-mmkv";

const featureFlagStorage = new MMKV({ id: "feature.flags" });

const FEATURE_FLAGS_KEY = "feature_flags";

export interface FeatureFlags {
  [key: string]: boolean;
}

export interface FeatureFlagMeta {
  key: string;
  defaultValue: boolean;
  label: string;
  description: string;
}

/**
 * Registry of all feature flags with metadata.
 * Add new flags here with their default values, labels, and descriptions.
 */
export const FEATURE_FLAG_REGISTRY: FeatureFlagMeta[] = [
  {
    key: "ENABLE_UPLOAD_MULTI_IMAGE_FLOW",
    defaultValue: false,
    label: "Upload Multi-Image Flow",
    description:
      "When enabled, users can select multiple photos from the library and each photo opens the edit screen where they can add a pin to keyplan, annotations, and a caption. When disabled, only one photo can be selected at a time and it is sent directly without the edit screen.",
  },
];

// Build DEFAULT_FEATURE_FLAGS from registry
export const DEFAULT_FEATURE_FLAGS: FeatureFlags =
  FEATURE_FLAG_REGISTRY.reduce<FeatureFlags>((acc, flag) => {
    acc[flag.key] = flag.defaultValue;
    return acc;
  }, {});

export const getFeatureFlags = (): FeatureFlags => {
  try {
    const data = featureFlagStorage.getString(FEATURE_FLAGS_KEY);
    if (data) {
      const stored = JSON.parse(data) as FeatureFlags;
      // Merge with defaults to ensure new flags are included
      return { ...DEFAULT_FEATURE_FLAGS, ...stored };
    }
  } catch (error) {
    console.error("Error getting feature flags:", error);
  }
  return { ...DEFAULT_FEATURE_FLAGS };
};

export const setFeatureFlag = (key: string, value: boolean): void => {
  try {
    const currentFlags = getFeatureFlags();
    currentFlags[key] = value;
    featureFlagStorage.set(FEATURE_FLAGS_KEY, JSON.stringify(currentFlags));
  } catch (error) {
    console.error("Error setting feature flag:", error);
  }
};

export const setFeatureFlags = (flags: FeatureFlags): void => {
  try {
    featureFlagStorage.set(FEATURE_FLAGS_KEY, JSON.stringify(flags));
  } catch (error) {
    console.error("Error setting feature flags:", error);
  }
};

export const getFeatureFlag = (key: string): boolean => {
  const flags = getFeatureFlags();
  return flags[key] ?? DEFAULT_FEATURE_FLAGS[key] ?? false;
};

export const clearFeatureFlags = (): void => {
  try {
    featureFlagStorage.delete(FEATURE_FLAGS_KEY);
  } catch (error) {
    console.error("Error clearing feature flags:", error);
  }
};
