import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";

import { Box } from "@/components/ui/box";
import { Center } from "@/components/ui/center";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Image } from "@/components/ui/image";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { tailwindColors } from "@/constants/Colors";
import { useTranslation } from "react-i18next";
import { TextInput } from "react-native";

interface Step1NameProps {
  firstName: string;
  lastName: string;
  onFirstNameChange: (text: string) => void;
  onLastNameChange: (text: string) => void;
  onContinue: () => void;
}

const Step1Name = ({
  firstName,
  lastName,
  onFirstNameChange,
  onLastNameChange,
  onContinue,
}: Step1NameProps) => {
  const { t } = useTranslation("auth");

  const canContinue = firstName.trim().length > 0 && lastName.trim().length > 0;

  return (
    <View style={styles.container}>
      <Center className="flex-1">
        <VStack className="flex-1 justify-between w-full">
          <VStack className="gap-y-4">
            <Center className="relative mt-20">
              <HStack className="items-center gap-3 mb-12">
                <Image
                  source={require("@/assets/images/id-icon.png")}
                  resizeMode="cover"
                  className="w-[32px] aspect-square"
                  alt="id-icon"
                />
                <Heading
                  size="2xl"
                  className="text-[#1B3E72] font-extrablack text-[28px]"
                >
                  {t("register.step1.title")}
                </Heading>
              </HStack>
              <Box className="mt-4 w-full">
                <HStack className="gap-3">
                  <View style={styles.inputContainer}>
                    <TextInput
                      style={styles.input}
                      placeholder={t("register.firstName")}
                      placeholderTextColor="#999999"
                      value={firstName}
                      onChangeText={onFirstNameChange}
                      autoCapitalize="words"
                    />
                  </View>
                  <View style={styles.inputContainer}>
                    <TextInput
                      style={styles.input}
                      placeholder={t("register.lastName")}
                      placeholderTextColor="#999999"
                      value={lastName}
                      onChangeText={onLastNameChange}
                      autoCapitalize="words"
                    />
                  </View>
                </HStack>
              </Box>
            </Center>
          </VStack>
          <VStack className="mb-20">
            <TouchableOpacity
              onPress={onContinue}
              style={[
                styles.continueButton,
                !canContinue && styles.continueButtonDisabled,
              ]}
              disabled={!canContinue}
              activeOpacity={0.5}
            >
              <Text className="text-center text-base color-white font-medium">
                {t("register.continue")}
              </Text>
            </TouchableOpacity>
          </VStack>
        </VStack>
      </Center>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 36,
    paddingTop: 60,
  },
  inputContainer: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tailwindColors.light.blue,
    paddingHorizontal: 16,
    paddingVertical: 12,
    height: 44,
    justifyContent: "center",
  },
  input: {
    fontSize: 16,
    color: "#000000",
    width: "100%",
  },
  continueButton: {
    backgroundColor: "#1B3E72",
    borderRadius: 25,
    paddingVertical: 16,
    width: "100%",
  },
  continueButtonDisabled: {
    opacity: 0.5,
  },
});

export default Step1Name;
