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

interface Step2UsernameProps {
  username: string;
  onUsernameChange: (text: string) => void;
  onContinue: () => void;
}

const Step2Username = ({
  username,
  onUsernameChange,
  onContinue,
}: Step2UsernameProps) => {
  const { t } = useTranslation("auth");

  const canContinue = username.trim().length > 0;

  return (
    <View style={styles.container}>
      <Center className="flex-1">
        <VStack className="flex-1 justify-between w-full">
          <VStack className="gap-y-4">
            <Center className="relative mt-20">
              <HStack className="items-center gap-3 mb-12">
                <Image
                  source={require("@/assets/images/tag-icon.png")}
                  resizeMode="cover"
                  className="w-[32px] aspect-square"
                  alt="tag-icon"
                />
                <Heading className="text-[#1B3E72] font-extrablack text-[28px]">
                  {t("register.step2.title")}
                </Heading>
              </HStack>
              <Box className="mt-4 w-full">
                <View style={styles.inputContainer}>
                  <TextInput
                    style={styles.input}
                    placeholder={t("register.step2.placeholder")}
                    placeholderTextColor="#999999"
                    value={username}
                    onChangeText={onUsernameChange}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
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
    backgroundColor: "white",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    height: 50,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: tailwindColors.light.blue,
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

export default Step2Username;
