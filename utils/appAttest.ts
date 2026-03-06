import * as AppIntegrity from "@expo/app-integrity";
import { Platform } from "react-native";

import { getServerChallenge } from "@/api/appAttest";
import Logger from "@/api/Logger";

export interface AppAttestResult {
  keyId?: string;
  attestationObject?: string;
  serverChallenge?: string;
}

/**
 * Perform complete App Attest flow for registration
 * Returns attestation data if successful, null if not supported or failed
 * This function gracefully handles errors and doesn't block registration
 */
export async function performRegistrationAttestation(): Promise<AppAttestResult | null> {
  // Only support iOS
  if (Platform.OS !== "ios") {
    Logger.log("App Attest: Not iOS platform, skipping");
    return null;
  }

  try {
    // Check if App Attest is supported
    if (!AppIntegrity.isSupported) {
      Logger.log("App Attest: Not supported on this device");
      return null;
    }

    // Step 1: Get server challenge
    // Challenge is one-time use, server just generates a random value
    Logger.log("App Attest: Getting server challenge...");
    const serverChallenge = await getServerChallenge();

    // Step 2: Generate key
    Logger.log("App Attest: Generating key...");
    const keyId = await AppIntegrity.generateKeyAsync();

    // Step 3: Attest the key
    Logger.log("App Attest: Attesting key...");
    const attestationObject = await AppIntegrity.attestKeyAsync(
      keyId,
      serverChallenge,
    );

    return {
      keyId,
      attestationObject,
      serverChallenge,
    };
  } catch (error: any) {
    // Log error but don't throw - registration should continue even if App Attest fails
    Logger.error("App Attest registration flow error", {
      message: error.message,
      code: error.code,
      error,
    });

    // Return null to indicate attestation failed but registration can continue
    return null;
  }
}
