import React from "react";
import { useTranslation } from "react-i18next";
import { Image, Pressable, Text, View } from "react-native";

interface GrantAccessStageProps {
  onGrantAccess: () => void;
  onManualEntry: () => void;
  error?: string;
  onRetry?: () => void;
}

const GrantAccessStage: React.FC<GrantAccessStageProps> = ({
  onGrantAccess,
  onManualEntry,
  error,
  onRetry,
}) => {
  const { t } = useTranslation("project");
  return (
    <View className="flex-1 items-center justify-around pt-10 pb-8 px-6">
      {/* Illustration */}
      <View className="items-center justify-center">
        <Image
          source={require("../../../../assets/images/grouped-construction-illustration.png")}
          resizeMode="contain"
        />
      </View>

      {/* Texts */}
      <View className="w-full items-center px-6">
        <Text className="text-xl font-bold text-center">
          {t("invite.allowContactsAccess")}
        </Text>
        <Text className="text-base text-center">
          {t("invite.inviteColleaguesEasily")}
        </Text>
      </View>

      {/* Error Message */}
      {error && (
        <View className="w-full items-center mb-4">
          <Text className="text-red-500 text-center text-sm px-4">{error}</Text>
        </View>
      )}

      {/* Buttons */}
      <View className="w-full items-center">
        <Pressable
          onPress={onGrantAccess}
          className="bg-[#1B3E72] py-3 w-4/5 rounded-2xl mb-3"
        >
          <Text className="text-base text-center text-white font-medium">
            {error ? t("invite.tryAgain") : t("invite.grantAccess")}
          </Text>
        </Pressable>

        <Pressable
          onPress={onManualEntry}
          className="border border-[#1B3E72] py-3 w-4/5 rounded-2xl"
        >
          <Text className="text-[#1B3E72] text-base text-center font-medium">
            {t("invite.enterPhoneManually")}
          </Text>
        </Pressable>
      </View>
    </View>
  );
};

export default GrantAccessStage;
