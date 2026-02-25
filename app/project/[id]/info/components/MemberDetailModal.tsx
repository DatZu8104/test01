import type { ProjectInvitation } from "@/api/Invitations";
import Logger from "@/api/Logger";
import CustomAvatar from "@/components/CustomAvatar";
import { useToast } from "@/components/ToastProvider";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { tailwindColors } from "@/constants/Colors";
import useDeleteInvitation from "@/hooks/react-query/useDeleteInvitation";
import useRemindInvitation from "@/hooks/react-query/useRemindInvitation";
import useRevokeInvitation from "@/hooks/react-query/useRevokeInvitation";
import useSendInvitation from "@/hooks/react-query/useSendInvitation";
import { useCreateOrOpenChannel } from "@/hooks/useCreateOrOpenChannel";
import type { User as ExtendedUser } from "@/hooks/useGetUsers";
import { projectState } from "@/recoil/projectState";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import React, { useEffect, useState } from "react";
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
import { useRecoilValue } from "recoil";

interface MemberDetailModalProps {
  visible: boolean;
  user?: ExtendedUser | null;
  invitation?: ProjectInvitation | null;
  onClose: () => void;
  onReInviteSuccess?: () => void;
  onRevokeSuccess?: () => void;
  onDeleteSuccess?: () => void;
}

const MemberDetailModal = ({
  visible,
  user,
  invitation,
  onClose,
  onReInviteSuccess,
  onRevokeSuccess,
  onDeleteSuccess,
}: MemberDetailModalProps) => {
  const { t } = useTranslation("project");
  const [isLoading, setIsLoading] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [editedName, setEditedName] = useState(invitation?.name || "");
  const insets = useSafeAreaInsets();
  const project = useRecoilValue(projectState);
  const { show: showToast } = useToast();
  const { createOrOpenChannel } = useCreateOrOpenChannel({
    onSuccess: onClose,
  });
  const sendInvitationMutation = useSendInvitation(() => {
    onClose();
    onReInviteSuccess?.();
  });
  const revokeInvitationMutation = useRevokeInvitation(() => {
    onClose();
  });
  const deleteInvitationMutation = useDeleteInvitation(() => {
    onClose();
  });
  const remindInvitationMutation = useRemindInvitation();

  // Determine if this is an invitation or a user
  const isInvitation = !!invitation;
  const isPendingInvitation = isInvitation && invitation?.status === "pending";
  const isRejectedInvitation =
    isInvitation && invitation?.status === "rejected";

  // Update edited name when invitation changes
  useEffect(() => {
    if (invitation?.name) {
      setEditedName(invitation.name);
    }
  }, [invitation?.name]);

  if (!user && !invitation) return null;

  const userName = user
    ? user.display_name || `${user.first_name} ${user.last_name}`
    : invitation?.name || invitation?.phone_number || "";
  const phoneNumber = user?.phone_number || invitation?.phone_number || "";
  const profileUrl =
    user?.profile_url || invitation?.thumbnail_url || undefined;

  // For pending invitations without user account, show phone number as the main identifier
  const displayName =
    isPendingInvitation && !invitation?.name ? phoneNumber : userName;

  const showInvalidInvitationAlert = (): void => {
    Alert.alert(
      t("details.error", { defaultValue: "Error" }),
      t("details.noInvitationId", {
        defaultValue: "No invitation ID available to perform this action",
      }),
    );
  };

  const handleCopyPhone = async () => {
    if (!phoneNumber || isCopying) return;
    try {
      setIsCopying(true);
      await Clipboard.setStringAsync(phoneNumber);
      showToast(
        t("details.phoneNumberCopied", {
          defaultValue: "Phone number copied to clipboard",
        }),
      );
      // Reset after 3 seconds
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
      await createOrOpenChannel(user);
    } catch (error) {
      Logger.error("Failed to create/open channel", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendReminder = async (): Promise<void> => {
    if (remindInvitationMutation.isPending) {
      return;
    }

    if (!invitation || invitation.status !== "pending") {
      // Safe no-op: button only shows for pending invitations, but keep handler resilient.
      return;
    }

    if (invitation.id == null || invitation.project_id == null) {
      showInvalidInvitationAlert();
      return;
    }

    try {
      await remindInvitationMutation.mutateAsync({
        invitationId: invitation.id,
        project_id: invitation.project_id,
      });
      Alert.alert(
        t("details.success", { defaultValue: "Success" }),
        t("details.reminderSent", {
          defaultValue: "Reminder sent",
        }),
      );
    } catch (error) {
      Logger.error("Failed to send invitation reminder", error);
      Alert.alert(
        t("details.error", { defaultValue: "Error" }),
        t("details.reminderFailed", {
          defaultValue: "Failed to send reminder. Please try again.",
        }),
      );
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

  const handleRevokeInvitation = async () => {
    if (revokeInvitationMutation.isPending) {
      return;
    }

    if (!invitation || invitation.id == null || invitation.project_id == null) {
      showInvalidInvitationAlert();
      return;
    }

    const invitationId = invitation.id;
    const projectId = invitation.project_id;

    Alert.alert(
      t("details.revoke", { defaultValue: "Revoke?" }),
      t("details.revokeMessage", {
        defaultValue:
          "this user will not have access to the project unless re-invited",
      }),
      [
        {
          text: t("details.cancel", { defaultValue: "Cancel" }),
          style: "cancel",
        },
        {
          text: t("details.revokeConfirm", { defaultValue: "Revoke" }),
          style: "destructive",
          onPress: async () => {
            try {
              await revokeInvitationMutation.mutateAsync({
                invitationId,
                project_id: projectId,
              });
              Alert.alert(
                t("details.success", { defaultValue: "Success" }),
                t("details.revokeSuccess", {
                  defaultValue: "Invitation revoked successfully",
                }),
              );
              onRevokeSuccess?.();
            } catch (error) {
              Logger.error("Failed to revoke invitation", error);
            }
          },
        },
      ],
    );
  };

  const handleDeleteInvitation = () => {
    if (deleteInvitationMutation.isPending) {
      return;
    }

    if (!invitation || invitation.id == null || invitation.project_id == null) {
      showInvalidInvitationAlert();
      return;
    }

    const invitationId = invitation.id;
    const projectId = invitation.project_id;

    Alert.alert(
      t("details.deleteInvitationTitle", {
        defaultValue: "Delete invitation?",
      }),
      t("details.deleteInvitationMessage", {
        defaultValue:
          "This user will not have access to the project unless re-invited",
      }),
      [
        {
          text: t("details.cancel", { defaultValue: "Cancel" }),
          style: "cancel",
        },
        {
          text: t("details.delete", { defaultValue: "Delete" }),
          style: "destructive",
          onPress: async () => {
            try {
              await deleteInvitationMutation.mutateAsync({
                invitationId,
                project_id: projectId,
              });
              Alert.alert(
                t("details.success", { defaultValue: "Success" }),
                t("details.deleteSuccess", {
                  defaultValue: "Invitation deleted successfully",
                }),
              );
              onDeleteSuccess?.();
            } catch (error) {
              Logger.error("Failed to delete invitation", error);
            }
          },
        },
      ],
    );
  };

  const handleReInvite = async () => {
    if (!project?.jiraProjectId) {
      Alert.alert(
        t("details.error", { defaultValue: "Error" }),
        t("details.projectNotFound", {
          defaultValue: "Project not found",
        }),
      );
      return;
    }

    if (!invitation?.phone_number) {
      Alert.alert(
        t("details.error", { defaultValue: "Error" }),
        t("details.noPhoneNumber", {
          defaultValue: "No phone number available for re-invitation",
        }),
      );
      return;
    }

    try {
      await sendInvitationMutation.mutateAsync({
        project_id: parseInt(project.jiraProjectId),
        project_name: project.name || "Unknown Project",
        invitees: [
          {
            type: "phone_number",
            value: invitation.phone_number,
          },
        ],
        channel_ids: [],
      });
      Alert.alert(
        t("details.success", { defaultValue: "Success" }),
        t("details.reInviteSuccess", {
          defaultValue: "Invitation sent successfully",
        }),
      );
    } catch (error) {
      Logger.error("Failed to re-invite user", error);
    }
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
              profileUrl={user?.profile_url || undefined}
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

            {/* Status Badge for Pending Invitations */}
            {isPendingInvitation && (
              <Box className="px-3 py-1 bg-warning-100 rounded-full mb-6">
                <HStack className="items-center">
                  <Ionicons
                    name="time-outline"
                    size={14}
                    color={tailwindColors.warning[600]}
                  />
                  <Text className="text-sm font-normal color-warning-600 ml-1">
                    {t("details.invitationPending", {
                      defaultValue: "Invitation pending",
                    })}
                  </Text>
                </HStack>
              </Box>
            )}

            {/* Status Badge for Rejected Invitations */}
            {isRejectedInvitation && (
              <Box className="px-3 py-1 bg-error-100 rounded-full mb-6">
                <HStack className="items-center">
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={tailwindColors.error[500]}
                  />
                  <Text className="text-sm font-normal color-error-500 ml-1">
                    {t("details.invitationRejected", {
                      defaultValue: "Invitation rejected",
                    })}
                  </Text>
                </HStack>
              </Box>
            )}

            {/* Action Buttons */}
            <VStack className="w-full gap-3">
              {/* Re-invite Button - Only for rejected invitations */}
              {isRejectedInvitation && (
                <TouchableOpacity
                  onPress={handleReInvite}
                  disabled={sendInvitationMutation.isPending}
                  className="w-full py-3 border border-[#00000061] rounded-xl items-center justify-center"
                  style={{
                    opacity: sendInvitationMutation.isPending ? 0.5 : 1,
                  }}
                >
                  <HStack className="items-center justify-center gap-2">
                    {sendInvitationMutation.isPending && (
                      <ActivityIndicator size="small" color="#111827" />
                    )}
                    <Text className="text-base font-medium color-typography-800">
                      {t("details.reInvite", { defaultValue: "Re-invite" })}
                    </Text>
                  </HStack>
                </TouchableOpacity>
              )}

              {/* Send reminder */}
              {isPendingInvitation && (
                <TouchableOpacity
                  onPress={handleSendReminder}
                  disabled={
                    remindInvitationMutation.isPending ||
                    invitation?.id == null ||
                    invitation?.project_id == null
                  }
                  className="w-full py-3 border border-[#00000061] rounded-xl items-center justify-center"
                  style={{
                    opacity:
                      remindInvitationMutation.isPending ||
                      invitation?.id == null ||
                      invitation?.project_id == null
                        ? 0.5
                        : 1,
                  }}
                >
                  <HStack className="items-center justify-center gap-2">
                    {remindInvitationMutation.isPending && (
                      <ActivityIndicator size="small" color="#111827" />
                    )}
                    <Text className="text-base font-medium color-typography-800">
                      {t("details.sendInvite", {
                        defaultValue: "Send a reminder",
                      })}
                    </Text>
                  </HStack>
                </TouchableOpacity>
              )}

              {/* Message Button - Only show for regular users, not invitations */}
              {!isInvitation && (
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
              )}

              {/* Call Button */}
              <TouchableOpacity
                onPress={handleCall}
                className="w-full py-3 border border-[#00000061] rounded-xl items-center justify-center"
              >
                <Text className="text-base font-medium color-typography-800">
                  {t("details.call", { defaultValue: "Call" })}
                </Text>
              </TouchableOpacity>

              {/* Revoke invitation Button */}
              {isPendingInvitation && (
                <TouchableOpacity
                  onPress={handleRevokeInvitation}
                  disabled={
                    revokeInvitationMutation.isPending ||
                    invitation?.id == null ||
                    invitation?.project_id == null
                  }
                  className="w-full py-3 border border-[#F87171] rounded-xl items-center justify-center"
                  style={{
                    opacity:
                      revokeInvitationMutation.isPending ||
                      invitation?.id == null ||
                      invitation?.project_id == null
                        ? 0.5
                        : 1,
                  }}
                >
                  <HStack className="items-center justify-center gap-2">
                    {revokeInvitationMutation.isPending && (
                      <ActivityIndicator size="small" color="#EF4444" />
                    )}
                    <Text className="text-base font-medium color-error-500">
                      {t("details.uninvite", { defaultValue: "Un-invite" })}
                    </Text>
                  </HStack>
                </TouchableOpacity>
              )}

              {/* Delete invitation */}
              {isRejectedInvitation && (
                <TouchableOpacity
                  onPress={handleDeleteInvitation}
                  disabled={
                    deleteInvitationMutation.isPending ||
                    invitation?.id == null ||
                    invitation?.project_id == null
                  }
                  className="w-full py-3 border border-[#F87171] rounded-xl items-center justify-center"
                  style={{
                    opacity:
                      deleteInvitationMutation.isPending ||
                      invitation?.id == null ||
                      invitation?.project_id == null
                        ? 0.5
                        : 1,
                  }}
                >
                  <HStack className="items-center justify-center gap-2">
                    {deleteInvitationMutation.isPending && (
                      <ActivityIndicator size="small" color="#EF4444" />
                    )}
                    <Text className="text-base font-medium color-error-500">
                      {t("details.deleteInvitation", {
                        defaultValue: "Delete invitation",
                      })}
                    </Text>
                  </HStack>
                </TouchableOpacity>
              )}
            </VStack>
          </VStack>
        </View>
      </View>
    </Modal>
  );
};

export default MemberDetailModal;
