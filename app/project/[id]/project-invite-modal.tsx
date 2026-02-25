import Logger from "@/api/Logger";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import useSendInvitation from "@/hooks/react-query/useSendInvitation";
import { authState } from "@/recoil/authAtom";
import { projectState } from "@/recoil/projectState";
import { isCurrentUserPhoneNumber } from "@/utils";
import * as Contacts from "expo-contacts";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Dimensions, Modal, View } from "react-native";
import { useRecoilState } from "recoil";

import LoadingIndicator from "@/components/LoadingIndicator";
import SafeAreaViewWrapper from "@/components/SafeAreaViewWrapper";
import AddToChatStage from "./components/AddToChatStage";
import GrantAccessStage from "./components/GrantAccessStage";
import InviteFlowNavigation from "./components/InviteFlowNavigation";
import SelectUsersStage from "./components/SelectUsersStage";
import {
  Contact,
  ContactType,
  InviteFlowState,
  InviteStage,
  SelectedUser,
} from "./types/invite-flow";

interface ProjectInviteModalProps {
  onClose: () => void;
  onSuccess?: () => void;
}

const ProjectInviteModal = ({
  onClose,
  onSuccess,
}: ProjectInviteModalProps) => {
  // Memoize window dimensions to avoid recalculation on every render
  const window = useMemo(() => Dimensions.get("window"), []);
  const [project] = useRecoilState(projectState);
  const [auth] = useRecoilState(authState);
  const { data: currentUser } = useGetCurrentUser();

  // Ref to prevent multiple simultaneous contacts fetches
  const isFetchingContactsRef = useRef(false);

  const onSendInvitationSuccess = () => {
    onClose();
    resetFlow();
    onSuccess?.();
  };
  const sendInvitationMutation = useSendInvitation(onSendInvitationSuccess);

  // State management
  const [flowState, setFlowState] = useState<InviteFlowState>({
    currentStage: InviteStage.GRANT_ACCESS,
    contacts: [],
    selectedUsers: [],
    selectedChats: [],
    isLoading: false,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [hasContactsPermission, setHasContactsPermission] = useState(false);

  // Transform contacts in a separate function to avoid blocking
  const transformContacts = useCallback(
    (contactsData: Contacts.Contact[]): Contact[] => {
      return contactsData
        .filter((contact) => contact.id && contact.name)
        .map((contact) => ({
          id: contact.id!,
          name: contact.name!,
          phoneNumbers:
            contact.phoneNumbers
              ?.map((pn) => pn.number)
              .filter((num): num is string => Boolean(num)) || [],
          profileUrl: contact.image?.uri,
          type: ContactType.CONTACT,
        }));
    },
    [],
  );

  const updateFlowToSelectUsers = useCallback(async () => {
    // Prevent multiple simultaneous calls
    if (isFetchingContactsRef.current) {
      return;
    }

    try {
      isFetchingContactsRef.current = true;
      updateFlowState({ isLoading: true });

      const { data } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers, Contacts.Fields.Name],
        sort: Contacts.SortTypes.FirstName,
      });

      // Transform contacts - this can be heavy with many contacts
      // Consider using InteractionManager.runAfterInteractions for very large lists
      const transformedContacts = transformContacts(data);

      updateFlowState({
        contacts: transformedContacts,
        currentStage: InviteStage.SELECT_USERS,
        isLoading: false,
      });
    } catch (error) {
      Logger.error("Failed to fetch contacts", error);
      updateFlowState({
        error: "Failed to load contacts",
        isLoading: false,
      });
    } finally {
      isFetchingContactsRef.current = false;
    }
  }, [transformContacts]);

  useEffect(() => {
    let isMounted = true;

    const checkGrantAccessPermission = async () => {
      try {
        // First check current permission status instead of requesting immediately
        const currentStatus = await Contacts.getPermissionsAsync();

        if (!isMounted) return;

        if (currentStatus.status === "granted") {
          setHasContactsPermission(true);
          // Only fetch if we don't already have contacts
          // Using ref to avoid dependency on flowState
          if (flowState.contacts.length === 0) {
            updateFlowToSelectUsers();
          }
        } else {
          setHasContactsPermission(false);
        }
      } catch (error) {
        Logger.error("Failed to check contacts permission", error);
        if (isMounted) {
          setHasContactsPermission(false);
        }
      }
    };

    checkGrantAccessPermission();

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run once on mount - intentionally exclude dependencies

  // Helper functions
  const updateFlowState = (updates: Partial<InviteFlowState>) => {
    setFlowState((prev) => ({ ...prev, ...updates }));
  };

  const resetFlow = () => {
    setFlowState({
      currentStage: InviteStage.GRANT_ACCESS,
      contacts: [],
      selectedUsers: [],
      selectedChats: [],
      isLoading: false,
    });
    setHasContactsPermission(false);
  };

  // Stage handlers
  const handleGrantAccess = async () => {
    // Clear any previous error
    updateFlowState({ isLoading: true, error: undefined });

    try {
      // First check current permission status
      const currentStatus = await Contacts.getPermissionsAsync();

      // If already granted, proceed directly
      if (currentStatus.status === "granted") {
        setHasContactsPermission(true);
        // Reuse the same function to avoid code duplication
        await updateFlowToSelectUsers();
        return;
      }

      // If not granted, request permission
      const { status } = await Contacts.requestPermissionsAsync();

      // Handle different permission states
      if (status === "undetermined") {
        // This shouldn't happen after getPermissionsAsync, but handle it
        setHasContactsPermission(false);
        updateFlowState({
          error: "Unable to determine permission status",
          isLoading: false,
        });
        return;
      }

      if (status === "granted") {
        setHasContactsPermission(true);
        updateFlowToSelectUsers();
      } else if (status === "denied") {
        // If denied, it means user has permanently denied permission

        setHasContactsPermission(false);
        updateFlowState({
          error:
            "Contacts permission denied. Please enable in Settings and try again.",
          isLoading: false,
        });

        // Don't automatically open settings, let user decide
      } else {
        // Other statuses (undetermined, etc.)
        setHasContactsPermission(false);
        updateFlowState({
          error: "Unable to access contacts",
          isLoading: false,
        });
      }
    } catch (error) {
      Logger.error("Failed to access contacts", error);
      setHasContactsPermission(false);
      updateFlowState({
        error: "Failed to access contacts",
        isLoading: false,
      });
    }
  };

  const handleManualEntry = () => {
    setHasContactsPermission(false);
    updateFlowState({
      contacts: [],
      currentStage: InviteStage.SELECT_USERS,
      isLoading: false,
    });
  };

  const handleUserSelect = (contact: Contact) => {
    const selectedUser: SelectedUser = {
      id: contact.id,
      name: contact.name,
      phoneNumber: contact.phoneNumbers[0] || "",
      profileUrl: contact.profileUrl,
      type: contact.type,
    };

    // Check if user is trying to invite themselves
    const currentUserPhone = currentUser?.phone_number || auth.phoneNumber;
    if (isCurrentUserPhoneNumber(selectedUser.phoneNumber, currentUserPhone)) {
      updateFlowState({
        error: "You cannot invite yourself to the project",
      });
      return;
    }

    const isAlreadySelected = flowState.selectedUsers.some(
      (user) => user.id === contact.id,
    );

    if (isAlreadySelected) {
      // Remove user
      updateFlowState({
        selectedUsers: flowState.selectedUsers.filter(
          (user) => user.id !== contact.id,
        ),
      });
    } else {
      // Add user
      updateFlowState({
        selectedUsers: [...flowState.selectedUsers, selectedUser],
        error: undefined, // Clear any previous error
      });
    }
  };

  const handleUserDeselect = (userId: string) => {
    updateFlowState({
      selectedUsers: flowState.selectedUsers.filter(
        (user) => user.id !== userId,
      ),
    });
  };

  const handleNextFromSelect = () => {
    updateFlowState({
      currentStage: InviteStage.ADD_TO_CHAT,
    });
  };

  const handleInvite = async () => {
    updateFlowState({ isLoading: true });

    try {
      // Transform selected users to invitees format
      const invitees = flowState.selectedUsers.map((user) => {
        // Check if user is a collaborator
        if (user.type === ContactType.COLLABORATOR) {
          return {
            type: "user_uuid" as const,
            value: user.id,
          };
        }
        return {
          type: "phone_number" as const,
          value: user.phoneNumber,
        };
      });

      const invitationData = {
        project_id: parseInt(project?.jiraProjectId || "0"),
        project_name: project?.name || "Unknown Project",
        invitees: invitees,
        channel_ids: flowState.selectedChats,
      };

      await sendInvitationMutation.mutateAsync(invitationData);
    } catch (error) {
      Logger.log(error);
      updateFlowState({
        error: "Failed to send invitations",
        isLoading: false,
      });
    }
  };

  const handleChatSelectionChange = (chatIds: string[]) => {
    updateFlowState({
      selectedChats: chatIds,
    });
  };

  const handleBack = () => {
    switch (flowState.currentStage) {
      case InviteStage.SELECT_USERS:
        updateFlowState({ currentStage: InviteStage.GRANT_ACCESS });
        break;
      case InviteStage.ADD_TO_CHAT:
        updateFlowState({ currentStage: InviteStage.SELECT_USERS });
        break;
    }
  };

  const handleCancel = () => {
    onClose();
    resetFlow();
  };

  // Render current stage
  const renderCurrentStage = () => {
    switch (flowState.currentStage) {
      case InviteStage.GRANT_ACCESS:
        return (
          <GrantAccessStage
            onGrantAccess={handleGrantAccess}
            onManualEntry={handleManualEntry}
            error={flowState.error}
          />
        );

      case InviteStage.SELECT_USERS:
        return (
          <SelectUsersStage
            contacts={flowState.contacts}
            selectedUsers={flowState.selectedUsers}
            onUserSelect={handleUserSelect}
            onUserDeselect={handleUserDeselect}
            searchQuery={searchQuery}
            hasContactsPermission={hasContactsPermission}
            error={flowState.error}
            currentUserPhoneNumber={
              currentUser?.phone_number || auth.phoneNumber
            }
          />
        );

      case InviteStage.ADD_TO_CHAT:
        return (
          <AddToChatStage
            selectedUsers={flowState.selectedUsers}
            selectedChats={flowState.selectedChats}
            onUserDeselect={handleUserDeselect}
            onChatSelectionChange={handleChatSelectionChange}
          />
        );

      default:
        return null;
    }
  };

  return (
    <Modal
      animationType="slide"
      onRequestClose={sendInvitationMutation.isPending ? undefined : onClose}
      statusBarTranslucent={true}
      transparent={true}
    >
      <View
        className="flex-1 justify-end"
        style={{
          backgroundColor: "rgba(0, 0, 0, 0.3)",
          width: window.width,
          height: window.height,
        }}
      >
        <SafeAreaViewWrapper
          style={{
            backgroundColor: "white",
            height: "92%",
            width: "100%",
            borderTopLeftRadius: 10,
            borderTopRightRadius: 10,
            overflow: "hidden",
            backdropFilter: "blur(10px)",
          }}
          useInsets
        >
          <InviteFlowNavigation
            currentStage={flowState.currentStage}
            onCancel={handleCancel}
            onBack={handleBack}
            onNext={handleNextFromSelect}
            onInvite={handleInvite}
            selectedUsersCount={flowState.selectedUsers.length}
            isLoading={flowState.isLoading || sendInvitationMutation.isPending}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
          />

          {renderCurrentStage()}

          {/* Loading overlay when sending invitation */}
          {sendInvitationMutation.isPending && (
            <LoadingIndicator
              overlay={true}
              mode="dark"
              size={80}
              overlayBackgroundColor="rgba(255, 255, 255, 0.8)"
            />
          )}
        </SafeAreaViewWrapper>
      </View>
    </Modal>
  );
};

export default ProjectInviteModal;
