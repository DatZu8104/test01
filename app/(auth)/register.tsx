import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";

import Logger from "@/api/Logger";
import { createUser, getAndroidIntegrityToken } from "@/api/user";
import { accountCreationProgressState } from "@/recoil/accountCreationProgressState";
import { authState } from "@/recoil/authAtom";
import { performRegistrationAttestation } from "@/utils/appAttest";
import { saveOnboardUser } from "@/utils/onboardUserStorage";
import { Ionicons } from "@expo/vector-icons";
import { useMutation } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import {
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRecoilState, useResetRecoilState } from "recoil";
import Step1Name from "./register/steps/Step1Name";
import Step2Username from "./register/steps/Step2Username";
import Step3ProfilePicture from "./register/steps/Step3ProfilePicture";
import Step4Languages from "./register/steps/Step4Languages";

interface LanguageField {
  id: string;
  value: string;
}

type AttestationData = {
  platform: "ios" | "android";
  attestationObject?: string;
  keyId?: string;
  serverChallenge?: string;
  integrityToken?: string;
} | null;

export default function RegisterScreen() {
  const { t } = useTranslation("auth");
  const router = useRouter();
  const window = Dimensions.get("window");
  const insets = useSafeAreaInsets();
  const [auth, setAuth] = useRecoilState(authState);
  const resetProgress = useResetRecoilState(accountCreationProgressState);

  const [currentStep, setCurrentStep] = useState(1);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [profilePicture, setProfilePicture] =
    useState<ImagePicker.ImagePickerAsset | null>(null);
  const [languages, setLanguages] = useState<LanguageField[]>([
    { id: "lang-1", value: "" },
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [attestationData, setAttestationData] = useState<AttestationData>(null);

  const createUserMutation = useMutation({
    mutationFn: createUser,
  });

  const isSubmittingRef = useRef(false);

  useEffect(() => {
    const prefetchAttestation = async () => {
      try {
        if (Platform.OS === "ios") {
          const data = await performRegistrationAttestation();
          if (data) {
            setAttestationData({
              platform: "ios",
              attestationObject: data.attestationObject,
              keyId: data.keyId,
              serverChallenge: data.serverChallenge,
            });
          }
        } else if (Platform.OS === "android") {
          const token = await getAndroidIntegrityToken();
          if (token) {
            setAttestationData({
              platform: "android",
              integrityToken: token,
            });
          }
        }
      } catch (error) {
        Logger.error("Failed to pre-fetch attestation:", error);
      }
    };
    prefetchAttestation();
  }, []);

  // Reset progress state when component mounts
  useEffect(() => {
    resetProgress();
  }, [resetProgress]);

  const handleStep1Continue = () => {
    if (firstName.trim() && lastName.trim()) {
      setUsername(`${firstName.trim()} ${lastName.trim()}`);
      setCurrentStep(2);
    }
  };

  const handleStep2Continue = () => {
    if (username.trim()) {
      setCurrentStep(3);
    }
  };

  const handleStep3Continue = () => {
    setCurrentStep(4);
  };

  const handleStep4Continue = async () => {
    if (
      languages.length > 0 &&
      languages.every((lang) => lang.value.trim().length > 0)
    ) {
      await handleSubmit();
    }
  };

  const handleSubmit = async () => {
    if (isSubmittingRef.current || createUserMutation.isPending) {
      Logger.log("Submission already in progress, skipping");
      return;
    }
    isSubmittingRef.current = true;
    setIsSubmitting(true);

    saveOnboardUser({
      avatar: profilePicture || undefined,
      fullName: `${firstName} ${lastName}`.trim(),
      displayName: username || undefined,
    });

    Logger.log("Creating user with auth:", auth);

    const messageLanguage = languages[0]?.value || undefined;
    const secondLanguage = languages[1]?.value || messageLanguage;

    const request: Parameters<typeof createUser>[0] = {
      firstName,
      lastName,
      phoneNumber: auth.phoneNumber,
      displayName: username || "",
      configurations: messageLanguage
        ? {
            messageLanguage,
            secondLanguage: secondLanguage || messageLanguage,
          }
        : undefined,
    };

    if (attestationData?.platform === "ios") {
      request.appAttestData = {
        attestationObject: attestationData.attestationObject!,
        keyId: attestationData.keyId!,
        serverChallenge: attestationData.serverChallenge!,
      };
    } else if (attestationData?.platform === "android") {
      request.androidIntegrityToken = attestationData.integrityToken;
    }

    // Fire the mutation (don't await)
    createUserMutation.mutate(request, {
      onSuccess: () => {
        Logger.log("User creation API call succeeded");
      },
      onError: (error: any) => {
        Logger.log("Account creation error:", error);
        // Error will be handled on ProjectsScreen via Recoil state
      },
    });

    // Navigate immediately - don't wait for API
    router.replace({
      pathname: "/project",
      params: { source: "register" },
    });
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    } else {
      router.back();
    }
  };

  const renderCurrentStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <Step1Name
            firstName={firstName}
            lastName={lastName}
            onFirstNameChange={setFirstName}
            onLastNameChange={setLastName}
            onContinue={handleStep1Continue}
          />
        );
      case 2:
        return (
          <Step2Username
            username={username}
            onUsernameChange={setUsername}
            onContinue={handleStep2Continue}
          />
        );
      case 3:
        return (
          <Step3ProfilePicture
            profilePicture={profilePicture}
            onProfilePictureChange={setProfilePicture}
            onContinue={handleStep3Continue}
          />
        );
      case 4:
        return (
          <Step4Languages
            languages={languages}
            onLanguagesChange={setLanguages}
            onContinue={handleStep4Continue}
            isLoading={isSubmitting}
          />
        );
      default:
        return null;
    }
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <LinearGradient
        colors={["rgba(190, 202, 229, 0.25)", "rgba(44, 106, 198, 0.25)"]}
        locations={[0.0231, 0.9769]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.122, y: 0.993 }}
        style={styles.gradient}
      />
      {currentStep > 1 && (
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Ionicons name="chevron-back-outline" size={24} color="#1B3E72" />
        </TouchableOpacity>
      )}

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {renderCurrentStep()}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  gradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  backButton: {
    position: "absolute",
    top: 20,
    left: 16,
    zIndex: 10,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
});
