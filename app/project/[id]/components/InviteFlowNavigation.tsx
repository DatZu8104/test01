import Input from "@/components/Input";
import { SearchIcon } from "@/components/ui/icon";
import { VStack } from "@/components/ui/vstack";
import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { InviteStage } from "../types/invite-flow";

interface InviteFlowNavigationProps {
  currentStage: InviteStage;
  onCancel: () => void;
  onBack?: () => void;
  onNext?: () => void;
  onInvite?: () => void;
  selectedUsersCount?: number;
  isLoading?: boolean;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
}

const getStageTitle = (stage: InviteStage, t: any): string => {
  switch (stage) {
    case InviteStage.GRANT_ACCESS:
      return t("invite.inviteFromContacts");
    case InviteStage.SELECT_USERS:
      return t("invite.selectContacts");
    case InviteStage.ADD_TO_CHAT:
      return t("invite.sendInvitations");
    default:
      return t("invite.inviteUsers");
  }
};

const InviteFlowNavigation: React.FC<InviteFlowNavigationProps> = ({
  currentStage,
  onCancel,
  onBack,
  onNext,
  onInvite,
  selectedUsersCount = 0,
  isLoading = false,
  searchQuery = "",
  onSearchChange,
}) => {
  const { t } = useTranslation("project");
  const renderRightButton = () => {
    switch (currentStage) {
      case InviteStage.GRANT_ACCESS:
        return <View className="w-12" />;

      case InviteStage.SELECT_USERS:
        const isNextDisabled = selectedUsersCount === 0;
        return (
          <Pressable
            onPress={onNext}
            disabled={isNextDisabled}
            accessibilityRole="button"
          >
            <Text
              className={`font-semibold text-lg ${
                isNextDisabled ? "text-gray-400" : "text-[#007AFF]"
              }`}
            >
              {t("invite.next")}
            </Text>
          </Pressable>
        );

      case InviteStage.ADD_TO_CHAT:
        return (
          <Pressable
            onPress={onInvite}
            disabled={isLoading}
            accessibilityRole="button"
          >
            <Text
              className={`font-semibold text-lg ${
                isLoading ? "text-gray-400" : "text-[#007AFF]"
              }`}
            >
              {isLoading ? t("invite.sending") : t("invite.invite")}
            </Text>
          </Pressable>
        );

      default:
        return <View className="w-12" />;
    }
  };

  const renderLeftButton = (t: any) => {
    switch (currentStage) {
      case InviteStage.GRANT_ACCESS:
      case InviteStage.SELECT_USERS:
        return (
          <Pressable onPress={onCancel} accessibilityRole="button">
            <Text className="font-medium text-lg text-[#007AFF]">
              {t("invite.cancel")}
            </Text>
          </Pressable>
        );

      case InviteStage.ADD_TO_CHAT:
        return (
          <Pressable
            onPress={onBack}
            disabled={isLoading}
            accessibilityRole="button"
          >
            <Text
              className={`font-medium text-lg ${
                isLoading ? "text-gray-400" : "text-[#007AFF]"
              }`}
            >
              {t("invite.back")}
            </Text>
          </Pressable>
        );

      default:
        return (
          <Pressable onPress={onCancel} accessibilityRole="button">
            <Text className="font-medium text-lg text-[#007AFF]">
              {t("invite.cancel")}
            </Text>
          </Pressable>
        );
    }
  };

  return (
    <VStack className="bg-white border-b border-gray-200">
      <View className="flex-row items-center justify-between px-6 py-3">
        {renderLeftButton(t)}

        <Text className="font-medium text-lg">
          {getStageTitle(currentStage, t)}
        </Text>

        {renderRightButton()}
      </View>

      {/* Search Section - Only show on SELECT_USERS stage */}
      {currentStage === InviteStage.SELECT_USERS && (
        <VStack className="gap-4 mb-4 p-2 py-0  bg-white">
          <Input
            className="min-h-[40] h-auto"
            placeholder={t("invite.searchNameOrNumber")}
            fieldProps={{
              onChangeText: onSearchChange,
              value: searchQuery,
            }}
            icon={SearchIcon}
          />
        </VStack>
      )}
    </VStack>
  );
};

export default InviteFlowNavigation;
