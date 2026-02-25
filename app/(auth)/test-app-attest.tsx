import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Alert, Platform, ScrollView, TouchableOpacity } from "react-native";

import { getAttestationChallenge } from "@/api/appAttest";
import Logger from "@/api/Logger";
import { createUser } from "@/api/user";
import LoadingIndicator from "@/components/LoadingIndicator";
import { Box } from "@/components/ui/box";
import { Button, ButtonText } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { ANDROID_CLOUD_PROJECT_NUMBER } from "@/constants/appIntegrity";
import * as AppIntegrity from "@expo/app-integrity";
import Constants from "expo-constants";

export default function TestAppAttestScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);

  const addLog = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev, `[${timestamp}] ${message}`]);
    Logger.log(message);
  };

  const clearLogs = () => {
    setLogs([]);
  };

  // Test iOS App Attest
  const handleTestIOS = async () => {
    setLoading(true);
    clearLogs();
    addLog("=== Testing iOS App Attest ===");

    try {
      if (Platform.OS !== "ios") {
        Alert.alert("Info", "This test is for iOS devices only");
        return;
      }

      addLog("✅ iOS platform detected");

      // Check if App Attest is supported
      if (!AppIntegrity.isSupported) {
        addLog("⚠️ App Attest not supported on this device");
        addLog("   Possible reasons:");
        addLog("   - Running on iOS Simulator (not supported)");
        addLog("   - Device doesn't have Secure Enclave");
        addLog("   - iOS version < 14.0");
        addLog("   - App Attest not enabled in Xcode");
        Alert.alert("Info", "App Attest not supported on this device");
        return;
      }

      addLog(`✅ App Attest supported: ${AppIntegrity.isSupported}`);

      // Get app configuration
      const appId = Constants.expoConfig?.ios?.bundleIdentifier;
      const teamId = Constants.expoConfig?.ios?.appleTeamId;
      addLog(`📱 App ID: ${appId}`);
      addLog(`👥 Team ID: ${teamId}`);

      // Get server challenge
      addLog("🔄 Getting server challenge...");
      const challenge = await getAttestationChallenge();
      addLog(`✅ Challenge received: ${challenge}...`);

      // Generate key
      addLog("🔑 Generating key...");
      const keyId = await AppIntegrity.generateKeyAsync();
      addLog(`✅ Key generated: ${keyId}...`);

      // Attest the key
      addLog("🔄 Attesting key...");
      const attestationObject = await AppIntegrity.attestKeyAsync(
        keyId,
        challenge,
      );
      addLog(`✅ Attestation completed`);
      addLog(`   Key ID: ${keyId.substring(0, 20)}...`);
      addLog(`   Attestation Object length: ${attestationObject.length} bytes`);

      // Create dummy account
      addLog("🔄 Creating dummy account...");
      const dummyUser = {
        firstName: "Test",
        lastName: "App Attest",
        email: `test.app-attest.${Date.now()}@example.com`,
        phoneNumber: "+6512345678",
        displayName: "Test App Attest User",
        appAttestData: {
          attestationObject,
          keyId,
          serverChallenge: challenge,
        },
      };

      const result = await createUser(dummyUser);
      addLog(`✅ Dummy account created successfully: ${result.id}`);
      addLog("");
      addLog("✅ Test completed successfully!");
      addLog("   Dummy account can be used for testing");
    } catch (error: any) {
      addLog(`❌ Error: ${error.message}`);
      if (error.code) {
        addLog(`   Error code: ${error.code}`);
      }
      Alert.alert("Error", error.message || "Unknown error occurred");
    } finally {
      setLoading(false);
    }
  };

  // Test Android Play Integrity
  const handleTestAndroid = async () => {
    setLoading(true);
    clearLogs();
    addLog("=== Testing Android Play Integrity ===");

    try {
      if (Platform.OS !== "android") {
        Alert.alert("Info", "This test is for Android devices only");
        return;
      }

      addLog("✅ Android platform detected");

      // Prepare integrity token provider
      addLog("🔄 Preparing integrity token provider...");
      addLog(`   Cloud Project Number: ${ANDROID_CLOUD_PROJECT_NUMBER}`);

      try {
        await AppIntegrity.prepareIntegrityTokenProviderAsync(
          ANDROID_CLOUD_PROJECT_NUMBER,
        );
        addLog("✅ Integrity token provider prepared");
      } catch (error: any) {
        addLog(`⚠️ Failed to prepare provider: ${error.message}`);
        addLog("   This might be expected on first run or if provider expired");
        // Continue anyway - provider might already be prepared
      }

      // Request integrity token
      const requestHash = `test-${Date.now()}`;
      addLog("🔄 Requesting Play Integrity token...");
      addLog(`   Request hash: ${requestHash}`);

      const token = await AppIntegrity.requestIntegrityCheckAsync(requestHash);
      addLog(`✅ Token received`);
      addLog(`   Token length: ${token.length} characters`);
      addLog(`   Token preview: ${token.substring(0, 50)}...`);
      addLog("");
      addLog("✅ Test completed successfully!");
      addLog("   Token can be sent to backend for verification");

      Alert.alert(
        "Success",
        `Android Play Integrity test completed!\n\nToken length: ${token.length} characters\n\nToken can be sent to backend for verification.`,
      );
    } catch (error: any) {
      addLog(`❌ Error: ${error.message}`);
      if (error.code) {
        addLog(`   Error code: ${error.code}`);
        addLog("");
        if (error.code === "ERR_APP_INTEGRITY_PROVIDER_INVALID") {
          addLog("Provider expired. Try preparing provider again.");
        }
        addLog("Possible reasons:");
        addLog("   - Running on emulator (not supported)");
        addLog("   - Google Play Services not available");
        addLog("   - Device doesn't support Play Integrity");
        addLog("   - Network connectivity issues");
      }
      Alert.alert("Error", error.message || "Unknown error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box className="flex-1 bg-primary-0">
      <VStack className="flex-1 p-4 gap-4">
        <Box className="flex-row items-center justify-between mb-4">
          <TouchableOpacity onPress={() => router.back()}>
            <Text className="text-white text-lg">← Back</Text>
          </TouchableOpacity>
          <Text className="text-white text-xl font-bold">
            App Integrity Test
          </Text>
          <Box className="w-12" />
        </Box>

        <ScrollView className="flex-1">
          <VStack className="gap-4">
            <Button
              onPress={handleTestIOS}
              disabled={loading}
              className="bg-blue-500"
            >
              <ButtonText className="text-white">
                Test iOS App Attest
              </ButtonText>
            </Button>

            <Button
              onPress={handleTestAndroid}
              disabled={loading}
              className="bg-green-500"
            >
              <ButtonText className="text-white">
                Test Android Play Integrity
              </ButtonText>
            </Button>

            {logs.length > 0 && (
              <Box className="mt-4">
                <Box className="flex-row justify-between items-center mb-2">
                  <Text className="text-white font-semibold">Logs:</Text>
                  <TouchableOpacity onPress={clearLogs}>
                    <Text className="text-blue-300">Clear</Text>
                  </TouchableOpacity>
                </Box>
                <Box className="bg-black/30 p-3 rounded-lg">
                  <ScrollView className="max-h-96">
                    {logs.map((log, index) => (
                      <Text
                        key={index}
                        className="text-white text-xs mb-1 font-mono"
                      >
                        {log}
                      </Text>
                    ))}
                  </ScrollView>
                </Box>
              </Box>
            )}
          </VStack>
        </ScrollView>

        {loading && (
          <Box className="absolute inset-0 bg-black/50 items-center justify-center">
            <LoadingIndicator mode="light" />
          </Box>
        )}
      </VStack>
    </Box>
  );
}
