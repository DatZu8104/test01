import Logger from "@/api/Logger";
import type { User } from "@/api/user";
import CustomAvatar from "@/components/CustomAvatar";
import CustomToast from "@/components/CustomToast";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useCreateOrOpenChannel } from "@/hooks/useCreateOrOpenChannel";
import type { User as ExtendedUser } from "@/hooks/useGetUsers";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface UserContactModalProps {
  visible: boolean;
  user: User | null;
  onClose: () => void;
}

const UserContactModal = ({
  visible,
  user,
  onClose,
}: UserContactModalProps) => {
  const { t } = useTranslation("project");
  const [isLoading, setIsLoading] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const insets = useSafeAreaInsets();
  const { createOrOpenChannel } = useCreateOrOpenChannel({
    onSuccess: onClose,
  });

  if (!user) return null;

  const userName =
    user.display_name ||
    `${user.first_name || ""} ${user.last_name || ""}`.trim() ||
    "User";
  const phoneNumber = user.phone_number || "";

  const handleCopyPhone = async () => {
    if (!phoneNumber || isCopying) return;
    try {
      setIsCopying(true);
      await Clipboard.setStringAsync(phoneNumber);
      setToastMessage(
        t("details.phoneNumberCopied", {
          defaultValue: "Phone number copied to clipboard",
        }),
      );
      setToastVisible(true);
      setTimeout(() => {
        setIsCopying(false);
      }, 3000);
    } catch (error) {
      Logger.error("Failed to copy phone number", error);
      setIsCopying(false);
    }
  };

  const handleMessage = async () => {
    if (!user) return;
    try {
      setIsLoading(true);
      // Convert User from API to ExtendedUser format for useCreateOrOpenChannel
      const extendedUser: ExtendedUser = {
        ...user,
        id: user.user_uuid,
        sendbirdUser: {
          user_id: user.sendbird_user_id ?? user.user_uuid,
          profile_url: user.profile_url || "",
          nickname: user.display_name,
          nick_name: user.display_name,
        },
      };
      await createOrOpenChannel(extendedUser);
    } catch (error) {
      Logger.error("Failed to create/open channel", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCall = () => {
    if (!phoneNumber) {
      Alert.alert(
        t("details.error", { defaultValue: "Error" }),
        t("details.noPhoneNumber", {
          defaultValue: "No phone number available",
        }),
      );
      return;
    }

    const phoneUrl = `tel:${phoneNumber.replace(/[\s\-\(\)]/g, "")}`;
    Linking.openURL(phoneUrl).catch((error) => {
      Logger.error("Failed to open phone dialer", error);
      Alert.alert(
        t("details.error", { defaultValue: "Error" }),
        t("details.callFailed", {
          defaultValue: "Failed to open phone dialer",
        }),
      );
    });
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      statusBarTranslucent={true}
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/50 justify-end">
        <TouchableOpacity
          activeOpacity={1}
          onPress={onClose}
          className="flex-1"
          testID="modal-backdrop"
        />
        <View
          className="bg-white w-full overflow-hidden"
          style={{
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            paddingBottom: insets.bottom,
          }}
        >
          {/* Close Button */}
          <TouchableOpacity
            onPress={onClose}
            className="absolute top-4 right-4 z-10 w-8 h-8 items-center justify-center rounded-full bg-gray-100"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            testID="close-button"
          >
            <Ionicons name="close" size={20} color="#666" />
          </TouchableOpacity>

          {/* Content */}
          <VStack className="items-center p-6 pt-8">
            {/* Profile Picture */}
            <CustomAvatar
              size="2xl"
              userName={userName}
              profileUrl={user.profile_url || undefined}
            />

            {/* Name */}
            <Text className="text-lg font-bold color-typography-900 mt-4 mb-2">
              {userName}
            </Text>

            {/* Phone Number with Copy Icon */}
            {phoneNumber && (
              <TouchableOpacity
                onPress={handleCopyPhone}
                disabled={isCopying}
                className="flex-row items-center mb-6"
                style={{ opacity: isCopying ? 0.5 : 1 }}
              >
                <Ionicons name="copy-outline" size={18} color="#666" />
                <Text className="text-sm color-typography-700 ml-2">
                  {phoneNumber}
                </Text>
              </TouchableOpacity>
            )}

            {/* Action Buttons */}
            <VStack className="w-full gap-3">
              {/* Message Button */}
              <TouchableOpacity
                onPress={handleMessage}
                disabled={isLoading}
                className="w-full py-3 border border-[#00000061] rounded-xl items-center justify-center"
                style={{ opacity: isLoading ? 0.5 : 1 }}
              >
                <HStack className="items-center justify-center gap-2">
                  {isLoading && (
                    <ActivityIndicator size="small" color="#111827" />
                  )}
                  <Text className="text-base font-medium color-typography-800">
                    {t("details.message", { defaultValue: "Message" })}
                  </Text>
                </HStack>
              </TouchableOpacity>

              {/* Call Button */}
              <TouchableOpacity
                onPress={handleCall}
                className="w-full py-3 border border-[#00000061] rounded-xl items-center justify-center"
              >
                <Text className="text-base font-medium color-typography-800">
                  {t("details.call", { defaultValue: "Call" })}
                </Text>
              </TouchableOpacity>
            </VStack>
          </VStack>
        </View>
        {/* Toast inside modal to ensure it appears above modal overlay */}
        <CustomToast
          visible={toastVisible}
          message={toastMessage}
          onHide={() => setToastVisible(false)}
        />
      </View>
    </Modal>
  );
};

export default UserContactModal;
