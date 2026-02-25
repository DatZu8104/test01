import { Box } from "@/components/ui/box";
import { Center } from "@/components/ui/center";
import { HStack } from "@/components/ui/hstack";
import { VStack } from "@/components/ui/vstack";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";

import Logger from "@/api/Logger";
import { Heading } from "@/components/ui/heading";
import { Image } from "@/components/ui/image";
import { Text } from "@/components/ui/text";
import { tailwindColors } from "@/constants/Colors";
import { useAuth0Interceptor } from "@/hooks/useAuth0Interceptor";
import { useAuthUserValidation } from "@/hooks/useAuthUserValidation";
import { authState } from "@/recoil/authAtom";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth0 } from "react-native-auth0";
import PhoneInput from "react-native-phone-number-input";
import { useRecoilState } from "recoil";

export default function OnSiteLoginScreen() {
  const { t } = useTranslation("auth");
  const [value, setValue] = useState("");
  const [formattedValue, setFormattedValue] = useState("");
  const phoneInput = useRef<PhoneInput>(null);
  const router = useRouter();
  const [auth, setAuth] = useRecoilState(authState);
  const { sendSMSCode, authorize } = useAuth0();
  const queryClient = useQueryClient();
  const { user, validateAndRedirect } = useAuthUserValidation();

  useAuth0Interceptor();

  const sendOtp = async () => {
    try {
      if (
        process.env.EXPO_PUBLIC_WHITELISTED_PHONE_NUMBER?.includes(
          formattedValue,
        )
      ) {
        await authorize({
          scope: "openid profile email offline_access",
          connection: "Username-Password-Authentication",
          audience: process.env.EXPO_PUBLIC_AUTH0_AUDIENCE,
        });
      } else {
        await sendSMSCode({
          phoneNumber: formattedValue,
        });
        setAuth({
          ...auth,
          phoneNumber: formattedValue,
        });
      }
    } catch (e) {
      Logger.log(e);
    }
  };

  useFocusEffect(
    useCallback(() => {
      queryClient.clear();
    }, [queryClient]),
  );

  // Validate user when Auth0 user object is available (after authorization)
  useEffect(() => {
    if (user) {
      validateAndRedirect("login");
    }
  }, [user, validateAndRedirect]);

  // useEffect(() => {
  //   const timer = setTimeout(() => {
  //     router.push("./register");
  //   }, 1000);
  //   return () => clearTimeout(timer);
  // }, [router]);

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
                  <HStack className="items-center gap-3 mb-12">
                    <Image
                      source={require("@/assets/images/phone-icon.png")}
                      resizeMode="cover"
                      className="w-[29px] aspect-square"
                      alt="phone-icon"
                    />
                    <Heading size="2xl" className="text-[#1B3E72]">
                      {t("login.enterPhoneNumber")}
                    </Heading>
                  </HStack>
                  <Box className="mt-4">
                    <PhoneInput
                      ref={phoneInput}
                      defaultCode="SG"
                      placeholder={t("login.phoneNumberPlaceholder")}
                      layout="first"
                      onChangeText={(text) => {
                        setValue(text);
                      }}
                      containerStyle={{
                        borderRadius: 14,
                        borderWidth: 1,
                        borderColor: tailwindColors.light.blue,
                      }}
                      textContainerStyle={{
                        borderTopRightRadius: 20,
                        borderBottomRightRadius: 20,
                      }}
                      onChangeFormattedText={(text) => {
                        setFormattedValue(text);
                      }}
                      withDarkTheme
                      autoFocus
                    />
                  </Box>
                </Center>
              </VStack>
              <VStack className="mb-20">
                <TouchableOpacity
                  onPress={() => sendOtp()}
                  style={{
                    backgroundColor: "#1B3E72",
                    ...(!phoneInput.current?.isValidNumber(value)
                      ? { opacity: 0.5 }
                      : {}),
                  }}
                  className="w-full rounded-full p-4"
                  disabled={!phoneInput.current?.isValidNumber(value)}
                  activeOpacity={0.5}
                >
                  <Text className="text-center text-base color-white font-medium">
                    {t("login.continue")}
                  </Text>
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
