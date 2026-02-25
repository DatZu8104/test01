import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth0 } from "react-native-auth0";
import { OtpInput, type OtpInputRef } from "react-native-otp-entry";
import { useRecoilState } from "recoil";

import { setToken } from "@/api/axios";
import Logger from "@/api/Logger";
import { useToast } from "@/components/ToastProvider";
import { Box } from "@/components/ui/box";
import { Center } from "@/components/ui/center";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Image } from "@/components/ui/image";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { tailwindColors } from "@/constants/Colors";
import { useAuthUserValidation } from "@/hooks/useAuthUserValidation";
import { authState } from "@/recoil/authAtom";
import {
  otpResendState,
  RESEND_COOLDOWN_SECONDS,
} from "@/recoil/otpResendState";
import { LinearGradient } from "expo-linear-gradient";

export default function OtpScreen() {
  const { t } = useTranslation("auth");
  const router = useRouter();
  const { show: showToast } = useToast();
  const [auth, setAuth] = useRecoilState(authState);
  const [otpCode, setOtpCode] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isError, setIsError] = useState({
    showBoxError: false,
    showTextError: false,
  });
  const otpInputRef = useRef<OtpInputRef>(null);
  const { authorizeWithSMS, sendSMSCode } = useAuth0();
  const [otpResend, setOtpResend] = useRecoilState(otpResendState);
  const [remainingTime, setRemainingTime] = useState(0);

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => {
        otpInputRef.current?.focus();
      }, 200);

      return () => clearTimeout(timer);
    }, []),
  );

  // Use validation hook with onboarding check and registration check enabled
  const { validateAndRedirect } = useAuthUserValidation({
    checkOnboarding: true,
    isRegistrationCheck: true,
  });

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Countdown timer effect
  useEffect(() => {
    const now = Date.now();
    const remaining = Math.max(
      0,
      Math.ceil((otpResend.cooldownEndTime - now) / 1000),
    );
    setRemainingTime(remaining);
    const interval = setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(
        0,
        Math.ceil((otpResend.cooldownEndTime - now) / 1000),
      );
      setRemainingTime(remaining);

      if (remaining === 0) {
        clearInterval(interval);
      }
    }, 1000);
    return () => {
      clearInterval(interval);
    };
  }, [otpResend.cooldownEndTime]);

  const sendOtp = async () => {
    // Don't allow resend if cooldown is active
    if (remainingTime > 0) {
      return;
    }

    try {
      await sendSMSCode({
        phoneNumber: auth.phoneNumber,
      });
      setIsError({ showBoxError: false, showTextError: false });

      // Update Recoil state with new cooldown
      const cooldownEndTime = Date.now() + RESEND_COOLDOWN_SECONDS * 1000;

      setOtpResend({
        cooldownEndTime,
      });
    } catch (e) {
      Logger.log(e);
    }
  };

  const verifyOtp = async () => {
    try {
      if (!auth.phoneNumber || isVerifying) {
        return;
      }

      setIsVerifying(true);

      const credentials = await authorizeWithSMS({
        code: otpCode,
        phoneNumber: auth.phoneNumber,
        audience: process.env.EXPO_PUBLIC_AUTH0_AUDIENCE,
        scope: "openid profile email offline_access",
      });
      setAuth({
        ...auth,
        phoneNumber: auth.phoneNumber,
        token: credentials!.accessToken,
        refreshToken: credentials!.refreshToken,
        expiresAt: credentials!.expiresAt,
      });
      setToken(credentials!.accessToken);

      // Validate user and navigate to appropriate screen
      // This checks: phone verified, user exists in backend, onboarding status
      await validateAndRedirect("login");
    } catch {
      // Other errors (wrong OTP, etc.)
      setIsVerifying(false);
      otpInputRef.current?.blur();
      setIsError({ showBoxError: true, showTextError: false });
      showToast(
        t("otp.error") || "That wasn't right, please try again",
        3000,
        "error",
        true,
      );
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={["rgba(190, 202, 229, 0.25)", "rgba(44, 106, 198, 0.25)"]}
        locations={[0.0231, 0.9769]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.122, y: 0.993 }}
        style={styles.gradient}
      />
      <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
        <Ionicons name="chevron-back-outline" size={24} color="#1B3E72" />
      </TouchableOpacity>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Center className="flex-1">
            <VStack className="flex-1 justify-between w-4/5">
              <VStack className="gap-y-4">
                <Center className="relative mt-20">
                  <HStack className="items-center gap-3 mb-4">
                    <Image
                      source={require("@/assets/images/otp-icon.png")}
                      resizeMode="cover"
                      className="w-[28px] aspect-square"
                      alt="otp-icon"
                    />
                    <Heading size="2xl" className="text-[#1B3E72] font-black">
                      {t("otp.title")}
                    </Heading>
                  </HStack>
                  <Box className="mt-6">
                    <OtpInput
                      ref={otpInputRef}
                      numberOfDigits={6}
                      focusColor={tailwindColors.light.blue}
                      onTextChange={(text) => {
                        setOtpCode(text);
                        setIsError({ ...isError, showBoxError: false });
                      }}
                      onFocus={() =>
                        setIsError({ ...isError, showBoxError: false })
                      }
                      theme={{
                        pinCodeTextStyle: {
                          color: "#262627",
                          fontSize: 24,
                          fontWeight: "bold",
                        },
                        pinCodeContainerStyle: {
                          borderColor: isError.showBoxError
                            ? "red"
                            : tailwindColors.light.blue,
                          backgroundColor: "white",
                        },
                      }}
                      textInputProps={{
                        accessibilityLabel: "One-Time Password",
                        textContentType:
                          Platform.OS === "ios" ? "oneTimeCode" : undefined,
                        autoComplete:
                          Platform.OS === "android" ? "sms-otp" : undefined,
                        autoFocus: false,
                      }}
                    />
                  </Box>
                  <VStack className="mt-4 justify-center items-center">
                    <HStack className="items-center gap-1">
                      <Text className="text-light-blue text-base">
                        {t("otp.didntReceiveCode") || "Didn't receive a code?"}
                      </Text>
                      <TouchableOpacity
                        onPress={() => {
                          sendOtp();
                        }}
                        disabled={remainingTime > 0}
                      >
                        <Text className="text-[#1B3E72] underline text-base font-semibold">
                          {remainingTime > 0
                            ? `Resend code in ${formatTime(remainingTime)}`
                            : t("otp.resendIt") || "Resend it"}
                        </Text>
                      </TouchableOpacity>
                    </HStack>
                  </VStack>
                </Center>
              </VStack>
              <VStack className="mb-20">
                <TouchableOpacity
                  onPress={() => verifyOtp()}
                  style={{
                    backgroundColor: "#1B3E72",
                    ...(otpCode.length !== 6 || isVerifying
                      ? { opacity: 0.5 }
                      : {}),
                  }}
                  className="w-full rounded-full p-4"
                  disabled={otpCode.length !== 6 || isVerifying}
                  activeOpacity={0.5}
                >
                  {isVerifying ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text className="text-center text-base color-white font-medium">
                      {t("login.continue")}
                    </Text>
                  )}
                </TouchableOpacity>
              </VStack>
            </VStack>
          </Center>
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
