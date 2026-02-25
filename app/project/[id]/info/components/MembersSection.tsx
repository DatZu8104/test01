import type { ProjectInvitation } from "@/api/Invitations";
import CustomAvatar from "@/components/CustomAvatar";
import LoadingIndicator from "@/components/LoadingIndicator";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { tailwindColors } from "@/constants/Colors";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import { useGetProjectInvitations } from "@/hooks/react-query/useGetProjectInvitations";
import { useRemoveUserFromProject } from "@/hooks/react-query/useRemoveUserFromProject";
import useGetUsers, { User as ExtendedUser } from "@/hooks/useGetUsers";
import { projectState } from "@/recoil/projectState";
import { Ionicons } from "@expo/vector-icons";
import classNames from "classnames";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, TouchableOpacity } from "react-native";
import { useRecoilValue } from "recoil";
import ProjectInviteModal from "../../project-invite-modal";
import MemberDetailModal from "./MemberDetailModal";
import RemoveIcon from "./RemoveIcon";

const MembersSection = () => {
  const { t } = useTranslation("project");
  const project = useRecoilValue(projectState);
  const {
    users = [],
    isLoading: isLoadingUsers,
    refetchUMSUsers,
  } = useGetUsers(project?.jiraProjectId || "");
  const { data: currentUser } = useGetCurrentUser();
  const {
    data: projectInvitations = [],
    isLoading: isLoadingInvitations,
    refetch: refetchInvitations,
  } = useGetProjectInvitations(project?.jiraProjectId || "");
  const removeUserMutation = useRemoveUserFromProject();
  const [isEditMode, setIsEditMode] = useState(false);
  const [isInviteModalVisible, setIsInviteModalVisible] = useState(false);
  const [selectedUser, setSelectedUser] = useState<ExtendedUser | null>(null);
  const [selectedPendingInvitation, setSelectedPendingInvitation] =
    useState<ProjectInvitation | null>(null);
  const [selectedRejectedInvitation, setSelectedRejectedInvitation] =
    useState<ProjectInvitation | null>(null);

  // Separate users by role (for now, we'll show all users together since role info may not be available)
  // TODO: Update when role information is available in user data
  const regularUsers = users; // All users shown together for now
  const observers: ExtendedUser[] = []; // Empty for now, can be populated when role data is available

  // Separate invitations by status
  const pendingInvitations = projectInvitations.filter(
    (inv) => inv.status === "pending",
  );
  const rejectedInvitations = projectInvitations.filter(
    (inv) => inv.status === "rejected",
  );

  const handleInviteModalClose = () => {
    setIsInviteModalVisible(false);
  };

  const handleInviteSuccess = () => {
    refetchInvitations();
    refetchUMSUsers();
  };

  const handleRemoveUser = (user: (typeof users)[0]) => {
    const userName =
      user.display_name || `${user.first_name} ${user.last_name}`;
    Alert.alert(
      t("details.removeMemberTitle", { userName }),
      t("details.removeMemberMessage"),
      [
        {
          text: t("details.cancel", { defaultValue: "Cancel" }),
          style: "cancel",
        },
        {
          text: t("details.remove", { defaultValue: "Remove" }),
          style: "destructive",
          onPress: () => {
            if (!project?.jiraProjectId) {
              Alert.alert(
                t("details.error", { defaultValue: "Error" }),
                t("details.projectNotFound", {
                  defaultValue: "Project not found",
                }),
              );
              return;
            }

            removeUserMutation.mutate(
              {
                projectId: project.jiraProjectId,
                userId: user.user_uuid,
              },
              {
                onSuccess: () => {
                  Alert.alert(
                    t("details.success", { defaultValue: "Success" }),
                    t("details.memberRemoved", {
                      defaultValue: "Member removed successfully",
                    }),
                  );
                  refetchUMSUsers();
                },
                onError: () => {
                  Alert.alert(
                    t("details.error", { defaultValue: "Error" }),
                    t("details.removeMemberError", {
                      defaultValue:
                        "Failed to remove member. Please try again.",
                    }),
                  );
                },
              },
            );
          },
        },
      ],
    );
  };

  return (
    <>
      <VStack className="w-full mb-4">
        {/* Header - Outside border */}
        <HStack className="items-center justify-between mb-3">
          <Text className="text-base font-medium color-typography-900">
            {t("details.members", { defaultValue: "Members" })}
          </Text>
          <TouchableOpacity onPress={() => setIsEditMode(!isEditMode)}>
            <Text
              className={classNames("text-base", {
                "text-info-500": isEditMode,
                "text-typography-500": !isEditMode,
              })}
            >
              {isEditMode
                ? t("details.done", { defaultValue: "done" })
                : t("details.edit")}
            </Text>
          </TouchableOpacity>
        </HStack>

        <Box className="w-full bg-white border border-gray-200 rounded-xl p-3">
          {/* Invite New User Button */}
          <TouchableOpacity
            onPress={() => setIsInviteModalVisible(true)}
            className="bg-white p-3 flex-row items-center rounded-xl"
          >
            <Box className="w-10 h-10 bg-blue-100 rounded-full items-center justify-center mr-3">
              <Ionicons
                name="add-outline"
                size={24}
                color={tailwindColors.info[500]}
              />
            </Box>
            <Text className="text-md font-medium color-typography-700">
              {t("details.inviteNewUser", { defaultValue: "Invite new user" })}
            </Text>
          </TouchableOpacity>

          {/* Divider */}
          {(regularUsers.length > 0 || observers.length > 0) && (
            <Box className="h-px bg-gray-200" />
          )}

          {/* Current Users/Observers List */}
          {(regularUsers.length > 0 || observers.length > 0) && (
            <VStack className="gap-0">
              {/* Regular Users */}
              {regularUsers.map((user: ExtendedUser, index: number) => (
                <TouchableOpacity
                  onPress={() => setSelectedUser(user)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <VStack key={user.id} className="gap-0">
                    <HStack className="flex-row items-center p-3">
                      {/* Avatar */}
                      <CustomAvatar
                        size="md"
                        userName={
                          user.display_name ||
                          `${user.first_name} ${user.last_name}`
                        }
                        profileUrl={user.profile_url || undefined}
                      />

                      {/* Name and Role */}
                      <HStack className="mx-3 flex-1 items-center justify-between">
                        <Text
                          className="text-md color-typography-900"
                          numberOfLines={1}
                        >
                          {user.display_name ||
                            `${user.first_name} ${user.last_name}`}
                        </Text>
                        <Text className="text-sm color-typography-500 mt-0.5">
                          {t("details.user", { defaultValue: "user" })}
                        </Text>
                      </HStack>

                      <Ionicons
                        name="chevron-forward-outline"
                        size={16}
                        color={tailwindColors.typography[400]}
                      />
                    </HStack>
                    {/* Separator line */}
                    {index < regularUsers.length - 1 && (
                      <Box className="h-px bg-gray-200" />
                    )}
                  </VStack>
                </TouchableOpacity>
              ))}

              {/* Observers */}
              {observers.length > 0 && regularUsers.length > 0 && (
                <Box className="h-px bg-gray-200" />
              )}
              {observers.map((user: ExtendedUser, index: number) => (
                <VStack key={user.id} className="gap-0">
                  <HStack className="flex-row items-center p-3">
                    {/* Avatar */}
                    <CustomAvatar
                      size="md"
                      userName={
                        user.display_name ||
                        `${user.first_name} ${user.last_name}`
                      }
                      profileUrl={user.profile_url || undefined}
                    />

                    {/* Icon - Remove when edit mode (only if not current user), Chevron when normal */}
                    {currentUser?.user_uuid !== user.user_uuid &&
                      (isEditMode ? (
                        <TouchableOpacity
                          onPress={() => handleRemoveUser(user)}
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                          disabled={removeUserMutation.isPending}
                        >
                          <RemoveIcon />
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          onPress={() => setSelectedUser(user)}
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                          <Ionicons
                            name="chevron-forward-outline"
                            size={20}
                            color={tailwindColors.typography[400]}
                          />
                        </TouchableOpacity>
                      ))}
                  </HStack>
                  {/* Separator line */}
                  {index < observers.length - 1 && (
                    <Box className="h-px bg-gray-200" />
                  )}
                </VStack>
              ))}
            </VStack>
          )}

          {/* Empty State for Users */}
          {regularUsers.length === 0 &&
            observers.length === 0 &&
            !isLoadingUsers && (
              <Text className="text-center text-sm color-typography-500 py-4">
                {t("details.noMembers", {
                  defaultValue: "No members yet",
                })}
              </Text>
            )}

          {/* Loading State */}
          {isLoadingUsers && (
            <Text className="text-center text-sm color-typography-500 py-4">
              {t("details.loading", { defaultValue: "Loading..." })}
            </Text>
          )}
        </Box>

        {/* Pending Invitations Section */}
        {(pendingInvitations.length > 0 || isLoadingInvitations) && (
          <VStack className="w-full mt-4">
            <Text className="text-sm color-typography-600 mb-3">
              {t("details.invitedUsers", {
                defaultValue: "Invited users",
              })}
            </Text>

            <Box className="w-full bg-white border border-gray-200 rounded-xl p-3">
              {pendingInvitations.length > 0 ? (
                <VStack className="gap-0">
                  {pendingInvitations.map((invitation, index) => (
                    <VStack key={invitation.id} className="gap-0">
                      <HStack className="flex-row items-center p-3 justify-between">
                        {/* Avatar */}
                        <CustomAvatar
                          size="md"
                          userName={
                            invitation.name || invitation.phone_number || ""
                          }
                          profileUrl={invitation.thumbnail_url || undefined}
                        />

                        {/* Name/Phone and Status */}
                        <HStack className="mx-3 flex-1 items-center justify-between">
                          {invitation.name &&
                          invitation.name !== invitation.phone_number ? (
                            <Text
                              className="text-md color-typography-900"
                              numberOfLines={1}
                            >
                              {invitation.name}
                            </Text>
                          ) : invitation.phone_number ? (
                            <HStack className="items-center">
                              <Text
                                className="text-md color-typography-900 ml-1"
                                numberOfLines={1}
                              >
                                {invitation.phone_number}
                              </Text>
                            </HStack>
                          ) : null}
                          <Box className="px-2 py-0.5 bg-warning-100 rounded-full self-start mt-1">
                            <HStack className="items-center">
                              <Ionicons
                                name="time-outline"
                                size={14}
                                color={tailwindColors.warning[600]}
                              />
                              <Text className="text-sm font-normal color-warning-600 ml-1">
                                {t("details.pending", {
                                  defaultValue: "Pending",
                                })}
                              </Text>
                            </HStack>
                          </Box>
                        </HStack>

                        {/* Chevron */}
                        <TouchableOpacity
                          onPress={() =>
                            setSelectedPendingInvitation(invitation)
                          }
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                          <Ionicons
                            name="chevron-forward-outline"
                            size={20}
                            color={tailwindColors.typography[400]}
                          />
                        </TouchableOpacity>
                      </HStack>
                      {index < pendingInvitations.length - 1 && (
                        <Box className="h-px bg-gray-200" />
                      )}
                    </VStack>
                  ))}
                </VStack>
              ) : isLoadingInvitations ? (
                <Text className="text-center text-sm color-typography-500 py-4">
                  {t("details.loading", { defaultValue: "Loading..." })}
                </Text>
              ) : (
                <Text className="text-center text-sm color-typography-500 py-4">
                  {t("details.noPendingInvitations", {
                    defaultValue: "No pending invitations",
                  })}
                </Text>
              )}
            </Box>
          </VStack>
        )}

        {/* Rejected Invitations Section */}
        {(rejectedInvitations.length > 0 || isLoadingInvitations) && (
          <VStack className="w-full mt-4">
            <Box className="w-full bg-white border border-gray-200 rounded-xl p-3">
              {rejectedInvitations.length > 0 ? (
                <VStack className="gap-0">
                  {rejectedInvitations.map((invitation, index) => (
                    <VStack key={invitation.id} className="gap-0">
                      <HStack className="flex-row items-center p-3">
                        {/* Avatar */}
                        <CustomAvatar
                          size="md"
                          userName={
                            invitation.name || invitation.phone_number || ""
                          }
                          profileUrl={invitation.thumbnail_url || undefined}
                        />

                        {/* Name and Status */}
                        <HStack className="mx-3 flex-1 items-center justify-between">
                          <Text
                            className="text-md color-typography-900"
                            numberOfLines={1}
                          >
                            {invitation.name || invitation.phone_number}
                          </Text>
                          <Box className="px-2 py-0.5 bg-error-100 rounded-full self-start mt-1">
                            <HStack className="items-center">
                              <Ionicons
                                name="alert-circle-outline"
                                size={14}
                                color={tailwindColors.error[500]}
                              />
                              <Text className="text-sm font-normal color-error-500 ml-1">
                                {t("details.rejected", {
                                  defaultValue: "Rejected",
                                })}
                              </Text>
                            </HStack>
                          </Box>
                        </HStack>

                        {/* Chevron */}
                        <TouchableOpacity
                          onPress={() =>
                            setSelectedRejectedInvitation(invitation)
                          }
                          hitSlop={{
                            top: 10,
                            bottom: 10,
                            left: 10,
                            right: 10,
                          }}
                        >
                          <Ionicons
                            name="chevron-forward-outline"
                            size={20}
                            color={tailwindColors.typography[400]}
                          />
                        </TouchableOpacity>
                      </HStack>
                      {index < rejectedInvitations.length - 1 && (
                        <Box className="h-px bg-gray-200" />
                      )}
                    </VStack>
                  ))}
                </VStack>
              ) : isLoadingInvitations ? (
                <Text className="text-center text-sm color-typography-500 py-4">
                  {t("details.loading", { defaultValue: "Loading..." })}
                </Text>
              ) : (
                <Text className="text-center text-sm color-typography-500 py-4">
                  {t("details.noRejectedInvitations", {
                    defaultValue: "No rejected invitations",
                  })}
                </Text>
              )}
            </Box>
          </VStack>
        )}
      </VStack>

      {/* Invite Modal */}
      {isInviteModalVisible && (
        <ProjectInviteModal
          onClose={handleInviteModalClose}
          onSuccess={handleInviteSuccess}
        />
      )}

      {/* Loading overlay when removing user */}
      {removeUserMutation.isPending && (
        <LoadingIndicator
          overlay={true}
          mode="dark"
          size={80}
          overlayBackgroundColor="rgba(255, 255, 255, 0.8)"
        />
      )}

      {/* Member Detail Modal - Used for users, pending, and rejected invitations */}
      <MemberDetailModal
        visible={
          selectedUser !== null ||
          selectedPendingInvitation !== null ||
          selectedRejectedInvitation !== null
        }
        user={selectedUser}
        invitation={selectedPendingInvitation || selectedRejectedInvitation}
        onClose={() => {
          setSelectedUser(null);
          setSelectedPendingInvitation(null);
          setSelectedRejectedInvitation(null);
        }}
        onReInviteSuccess={handleInviteSuccess}
        onRevokeSuccess={handleInviteSuccess}
        onDeleteSuccess={handleInviteSuccess}
      />
    </>
  );
};

export default MembersSection;
