import React, { useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Modal,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

import Container from "@/components/Container";
import Input from "@/components/Input";
import { Box } from "@/components/ui/box";
import { Center } from "@/components/ui/center";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Icon, SearchIcon } from "@/components/ui/icon";
import { Image as UIImage } from "@/components/ui/image";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { Languages as LanguagesList } from "@/constants/Languages";
import { languageState } from "@/recoil/languageAtom";
import { Image } from "expo-image";
import { CheckIcon, ChevronRightIcon, X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRecoilState } from "recoil";

interface LanguageField {
  id: string;
  value: string; // Language code
}

interface Step4LanguagesProps {
  languages: LanguageField[];
  onLanguagesChange: (languages: LanguageField[]) => void;
  onContinue: () => void;
  isLoading?: boolean;
}

const Step4Languages = ({
  languages,
  onLanguagesChange,
  onContinue,
  isLoading = false,
}: Step4LanguagesProps) => {
  const { t } = useTranslation("auth");
  const insets = useSafeAreaInsets();
  const { width, height } = Dimensions.get("window");
  const [selectedLanguage, setSelectedLanguage] = useRecoilState(languageState);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [selectedLanguageId, setSelectedLanguageId] = useState<string | null>(
    null,
  );
  const [searchLanguage, setSearchLanguage] = useState<string>("");
  const [isNewLanguage, setIsNewLanguage] = useState<boolean>(false);

  const getLanguageDisplayName = (code: string) => {
    const language = LanguagesList.find((lang) => lang.code === code);
    if (!language) return "";
    // Extract the main name (before the slash if exists)
    const mainName = language.name.split("/")[0].trim();
    // Get the code in uppercase
    const codeUpper = code.toUpperCase();
    return `${mainName} (${codeUpper})`;
  };

  const handleLanguageSelect = (languageId: string, languageCode: string) => {
    const updated = languages.map((lang) =>
      lang.id === languageId ? { ...lang, value: languageCode } : lang,
    );
    onLanguagesChange(updated);

    // Update Recoil state
    const languageIndex = languages.findIndex((lang) => lang.id === languageId);
    if (languageIndex === 0) {
      // First language -> messageLanguage
      setSelectedLanguage({
        ...selectedLanguage,
        messageLanguage: languageCode as any,
      });
    } else if (languageIndex === 1) {
      // Second language -> secondLanguage
      setSelectedLanguage({
        ...selectedLanguage,
        secondLanguage: languageCode as any,
      });
    }
    setIsNewLanguage(false);
    setShowLanguageModal(false);
    setSelectedLanguageId(null);
    setSearchLanguage("");
  };

  const handleAddLanguage = () => {
    if (languages.length >= 2) return;
    const newId = `lang-${Date.now()}`;
    const newLanguages = [...languages, { id: newId, value: "" }];
    setTimeout(() => {
      onLanguagesChange(newLanguages);
    }, 300);

    setSelectedLanguageId(newId);
    setShowLanguageModal(true);
    setIsNewLanguage(true);
  };

  const handleRemoveLanguage = (languageId: string) => {
    const languageIndex = languages.findIndex((lang) => lang.id === languageId);
    if (languageIndex === -1) return;

    // Remove from languages array
    const updated = languages.filter((lang) => lang.id !== languageId);
    onLanguagesChange(updated);

    // Update Recoil state - clear the corresponding language
    if (languageIndex === 0) {
      // First language -> clear messageLanguage
      setSelectedLanguage({
        ...selectedLanguage,
        messageLanguage: null,
      });
    } else if (languageIndex === 1) {
      // Second language -> clear secondLanguage
      setSelectedLanguage({
        ...selectedLanguage,
        secondLanguage: null,
      });
    }
  };

  const openLanguageModal = (languageId: string) => {
    setSelectedLanguageId(languageId);
    setShowLanguageModal(true);
    setSearchLanguage("");
  };

  const isLanguageSelected = (languageCode: string) => {
    if (!selectedLanguageId) return false;
    const selectedLang = languages.find(
      (lang) => lang.id === selectedLanguageId,
    );
    return selectedLang?.value === languageCode;
  };

  const canContinue =
    languages.length > 0 &&
    languages.every((lang) => lang.value.trim().length > 0);

  return (
    <View style={styles.container}>
      <Center className="flex-1">
        <VStack className="flex-1 justify-between w-full">
          <VStack className="gap-y-4">
            <Center className="relative mt-20">
              <HStack className="items-center gap-3 mb-12">
                <UIImage
                  source={require("@/assets/images/language-icon.png")}
                  resizeMode="cover"
                  className="w-[28px] aspect-square"
                  alt="language-icon"
                />
                <Heading size="2xl" className="text-[#1B3E72] text-center">
                  {t("register.step4.title")}
                </Heading>
              </HStack>
              <Box className="mt-4 w-full">
                <VStack className="gap-4">
                  {languages.map((lang, index) => (
                    <Box
                      key={lang.id}
                      className="relative flex flex-column justify-between w-full border-light-blue border border-solid rounded-lg bg-[#FFF] px-3 py-2.5"
                    >
                      <TouchableOpacity
                        onPress={() => openLanguageModal(lang.id)}
                        activeOpacity={0.7}
                        className="flex-1"
                      >
                        <Box className="flex flex-row items-center justify-between w-full">
                          {!lang.value && (
                            <Box className="flex flex-row items-center gap-x-2">
                              <Text className="text-typography-800 font-geist">
                                {`${index + 1}${index === 0 ? "st" : index === 1 ? "nd" : index === 2 ? "rd" : "th"} ${t("register.step4.language")}`}
                              </Text>
                            </Box>
                          )}

                          <HStack className="items-center gap-x-1">
                            {lang.value && (
                              <Text
                                className="text-typography-800 max-w-[150px] font-geist"
                                numberOfLines={1}
                                ellipsizeMode="tail"
                              >
                                {getLanguageDisplayName(lang.value)}
                              </Text>
                            )}
                          </HStack>
                          <Icon
                            as={ChevronRightIcon}
                            className="text-typography-600"
                          />
                        </Box>
                      </TouchableOpacity>
                      {index === 1 && (
                        <TouchableOpacity
                          onPress={() => handleRemoveLanguage(lang.id)}
                          activeOpacity={0.7}
                          style={{
                            position: "absolute",
                            top: -8,
                            right: -8,
                            backgroundColor: "#BCBDBD",
                          }}
                          className="w-6 h-6 rounded-full items-center justify-center z-10"
                        >
                          <Icon as={X} className="text-white" size="sm" />
                        </TouchableOpacity>
                      )}
                    </Box>
                  ))}
                  {languages.length < 2 && (
                    <TouchableOpacity
                      onPress={handleAddLanguage}
                      style={styles.addButton}
                      activeOpacity={0.7}
                    >
                      <HStack className="items-center gap-2">
                        <Image
                          source={require("@/assets/images/plus.svg")}
                          style={{ width: 24, height: 24 }}
                          contentFit="contain"
                        />
                        <Text className="text-[#1B3E72] text-lg font-semibold">
                          {t("register.step4.addAnother")}
                        </Text>
                      </HStack>
                    </TouchableOpacity>
                  )}
                </VStack>
              </Box>
              <Text className="text-center text-base color-[#1B3E72BF] mt-14">
                {t("register.step4.subtitle")}
              </Text>
            </Center>
          </VStack>
          <VStack className="mb-20">
            <TouchableOpacity
              onPress={onContinue}
              style={[
                styles.continueButton,
                (!canContinue || isLoading) && styles.continueButtonDisabled,
              ]}
              disabled={!canContinue || isLoading}
              activeOpacity={0.5}
            >
              <HStack className="items-center justify-center gap-2">
                {isLoading && (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                )}
                <Text className="text-center text-base color-white font-medium">
                  {t("register.continue")}
                </Text>
              </HStack>
            </TouchableOpacity>
          </VStack>
        </VStack>
      </Center>
      <Modal
        style={{ width, height }}
        animationType="slide"
        visible={showLanguageModal}
        onRequestClose={() => {
          setShowLanguageModal(false);
          setSelectedLanguageId(null);
          setSearchLanguage("");
        }}
        className="flex-1"
      >
        <Container
          as={Box}
          style={{
            width,
            height,
            paddingTop: insets.top,
          }}
          className="bg-[#F6F6F6] z-50"
        >
          <VStack className="gap-4">
            <HStack className="relative justify-center items-center">
              <TouchableOpacity
                className="absolute left-0"
                onPress={() => {
                  setShowLanguageModal(false);
                  setSelectedLanguageId(null);
                  setSearchLanguage("");
                  if (isNewLanguage && selectedLanguageId) {
                    handleRemoveLanguage(selectedLanguageId);
                    setIsNewLanguage(false);
                  }
                }}
              >
                <Text className="color-tertiary-0" size="lg">
                  {t("register.step4.cancel") || "Cancel"}
                </Text>
              </TouchableOpacity>
              <Text className="text-typography-900" size="xl">
                {t("register.step4.modalTitle") || "Language"}
              </Text>
            </HStack>
            <Text className="text-typography-500 text-sm">
              {t("register.step4.modalDescription") ||
                "All incoming messages will be translated into your selected language. Voice messages will be transcribed in this language."}
            </Text>
          </VStack>
          <Box>
            <Input
              className="my-4 text-lg bg-[#EDEDED] rounded-lg"
              placeholder={t("register.step4.searchPlaceholder") || "Search..."}
              size="lg"
              icon={SearchIcon}
              fieldProps={{
                onChangeText: (text: string) => {
                  setSearchLanguage(text);
                },
                value: searchLanguage,
              }}
            />
          </Box>
          <Box className="bg-white rounded-lg px-3 py-2">
            {LanguagesList.filter((language) =>
              language.name
                .toLowerCase()
                .includes(searchLanguage?.toLowerCase() || ""),
            ).map((language, index) => (
              <TouchableOpacity
                onPress={() => {
                  if (selectedLanguageId) {
                    handleLanguageSelect(selectedLanguageId, language.code);
                  }
                }}
                className={`flex flex-row items-center justify-between py-3 ${
                  index > 0 ? "border-t border-gray-200" : ""
                }`}
                key={language.code}
              >
                <Text className="text-typography-700 ml-2">
                  {language.name}
                </Text>
                {selectedLanguageId && isLanguageSelected(language.code) && (
                  <Icon as={CheckIcon} className="text-info-500" size="xl" />
                )}
              </TouchableOpacity>
            ))}
          </Box>
        </Container>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 36,
    paddingTop: 60,
  },
  addButton: {
    paddingVertical: 12,
    alignItems: "center",
  },
  removeButton: {
    padding: 4,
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

export default Step4Languages;
