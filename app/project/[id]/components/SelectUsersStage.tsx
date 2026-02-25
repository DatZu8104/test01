// Input removed - search is now in InviteFlowNavigation
import CustomAvatar from "@/components/CustomAvatar";
import LoadingIndicator from "@/components/LoadingIndicator";
import PopoverInput from "@/components/PopoverInput";
import ContactSelectorIcon from "@/components/svg/ContactSelector";
import { Box } from "@/components/ui/box";
import { Divider } from "@/components/ui/divider";
import { HStack } from "@/components/ui/hstack";
import { VStack } from "@/components/ui/vstack";
import useGetExternalProjectUsers from "@/hooks/react-query/useGetExternalProjectUsers";
import { projectState } from "@/recoil/projectState";
import { isCurrentUserPhoneNumber } from "@/utils";
import React, { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, ScrollView, Text, View } from "react-native";
import PhoneInput from "react-native-phone-number-input";
import { useRecoilState } from "recoil";
import { Contact, ContactType, SelectedUser } from "../types/invite-flow";
import { SelectedUserChip } from "./SelectedUserChip";

interface SelectUsersStageProps {
  contacts: Contact[];
  selectedUsers: SelectedUser[];
  onUserSelect: (user: Contact) => void;
  onUserDeselect: (userId: string) => void;
  searchQuery?: string;
  hasContactsPermission?: boolean;
  error?: string;
  currentUserPhoneNumber?: string;
}

interface ExistingCollaborator {
  id: number;
  first_name: string;
  last_name: string;
  display_name: string;
  email_address: string | null;
  user_uuid: string;
  phone_number: string;
  profile_url: string | null;
}

const SelectUsersStage: React.FC<SelectUsersStageProps> = ({
  contacts,
  selectedUsers,
  onUserSelect,
  onUserDeselect,
  searchQuery = "",
  hasContactsPermission = false,
  error,
  currentUserPhoneNumber,
}) => {
  const { t } = useTranslation("project");
  const [selectedAccess, setSelectedAccess] =
    useState<(typeof accessOptions)[number]["value"]>("standard-user");
  const [project] = useRecoilState(projectState);
  const phoneInputRef = useRef<PhoneInput>(null);

  // Normalize search query once - trim and lowercase for consistent matching
  const normalizedSearchQuery = useMemo(
    () => (searchQuery ?? "").trim().toLowerCase(),
    [searchQuery],
  );

  // Normalize search query for phone number matching (remove all non-digits)
  const normalizedSearchQueryForPhone = useMemo(
    () => normalizedSearchQuery.replace(/\D/g, ""),
    [normalizedSearchQuery],
  );

  // Fetch existing collaborators from API
  const {
    data: existingCollaborators = [],
    isLoading: isLoadingCollaborators,
  } = useGetExternalProjectUsers(project?.jiraProjectId || "");

  const accessOptions = [
    { label: t("invite.accessLevels.admin"), value: "admin" },
    { label: t("invite.accessLevels.standardUser"), value: "standard-user" },
    { label: t("invite.accessLevels.observer"), value: "observer" },
    { label: t("invite.accessLevels.superAdmin"), value: "super-admin" },
  ] as const;

  // Memoize normalized phone numbers for existing collaborators to avoid repeated processing
  const normalizedCollaboratorPhones = useMemo(
    () =>
      new Set(
        existingCollaborators.map((collab) =>
          collab.phone_number?.replace(/\D/g, ""),
        ),
      ),
    [existingCollaborators],
  );

  // Memoize normalized current user phone
  const normalizedCurrentUserPhone = useMemo(
    () => currentUserPhoneNumber?.replace(/\D/g, ""),
    [currentUserPhoneNumber],
  );

  // Memoize filtered contacts - this is expensive with many contacts
  // Require minimum 2 characters to prevent loading all 3k+ contacts into memory
  const MIN_SEARCH_LENGTH = 2;
  const filteredContacts = useMemo(() => {
    if (!hasContactsPermission || contacts.length === 0) {
      return [];
    }

    // Require minimum search length to prevent loading all contacts
    if (normalizedSearchQuery.length < MIN_SEARCH_LENGTH) {
      return [];
    }

    return contacts
      .filter((contact) => {
        // Search in name
        if (contact.name?.toLowerCase().includes(normalizedSearchQuery)) {
          return true;
        }

        // Search in phone numbers - normalize for consistent matching
        // Only match if search query contains digits
        if (normalizedSearchQueryForPhone) {
          return contact.phoneNumbers.some((phone) => {
            const normalizedPhone = phone?.replace(/\D/g, "");
            return (
              normalizedPhone &&
              normalizedPhone.includes(normalizedSearchQueryForPhone)
            );
          });
        }
        return false;
      })
      .map((contact) => ({
        ...contact,
        type: ContactType.CONTACT,
      }))
      .filter((contact) => {
        // Remove contacts that have phone numbers matching existing collaborators
        const hasMatchingCollaborator = contact.phoneNumbers.some((phone) => {
          const normalizedPhone = phone?.replace(/\D/g, "");
          return (
            normalizedPhone && normalizedCollaboratorPhones.has(normalizedPhone)
          );
        });

        // Remove contacts that have phone numbers matching current user
        const isCurrentUser =
          normalizedCurrentUserPhone &&
          contact.phoneNumbers.some((phone) => {
            const normalizedPhone = phone?.replace(/\D/g, "");
            return (
              normalizedPhone &&
              isCurrentUserPhoneNumber(phone, currentUserPhoneNumber || "")
            );
          });

        return !hasMatchingCollaborator && !isCurrentUser;
      });
  }, [
    hasContactsPermission,
    contacts,
    normalizedSearchQuery,
    normalizedSearchQueryForPhone,
    normalizedCollaboratorPhones,
    normalizedCurrentUserPhone,
    currentUserPhoneNumber,
  ]);

  // Memoize filtered collaborators based on search query
  const filteredCollaborators = useMemo(() => {
    if (!normalizedSearchQuery) {
      return existingCollaborators;
    }

    return existingCollaborators
      .filter(
        (collaborator) =>
          collaborator.display_name
            ?.toLowerCase()
            ?.includes(normalizedSearchQuery) ||
          collaborator.first_name
            ?.toLowerCase()
            ?.includes(normalizedSearchQuery) ||
          collaborator.last_name
            ?.toLowerCase()
            ?.includes(normalizedSearchQuery) ||
          (normalizedSearchQueryForPhone &&
            collaborator.phone_number &&
            collaborator.phone_number
              .replace(/\D/g, "")
              .includes(normalizedSearchQueryForPhone)),
      )
      .filter((collaborator) => {
        // Remove current user from collaborators list
        if (currentUserPhoneNumber) {
          return !isCurrentUserPhoneNumber(
            collaborator.phone_number,
            currentUserPhoneNumber,
          );
        }
        return true;
      })
      .map((collaborator) => ({
        ...collaborator,
        type: ContactType.COLLABORATOR,
      }));
  }, [
    existingCollaborators,
    normalizedSearchQuery,
    normalizedSearchQueryForPhone,
    currentUserPhoneNumber,
  ]);

  // Check if searchQuery is a valid phone number and create new contact if needed
  const isSearchQueryValidPhone = (): boolean => {
    if (!phoneInputRef.current || !normalizedSearchQuery) return false;
    // Use original searchQuery for validation (PhoneInput needs formatted input)
    return phoneInputRef.current.isValidNumber(searchQuery?.trim() ?? "");
  };

  // Create new contact from valid phone number if not found in existing data
  const createNewContactFromPhone = (): Contact | null => {
    if (!isSearchQueryValidPhone()) return null;

    const trimmedSearchQuery = searchQuery?.trim() ?? "";

    // Check if this phone number belongs to the current user
    if (
      currentUserPhoneNumber &&
      isCurrentUserPhoneNumber(trimmedSearchQuery, currentUserPhoneNumber)
    )
      return null;

    // Check if this phone number already exists in contacts or collaborators
    // Use normalized phone matching for consistent duplicate detection
    const phoneExists =
      filteredContacts.some((contact) =>
        contact.phoneNumbers.some((phone) => {
          const normalizedPhone = phone?.replace(/\D/g, "");
          return (
            normalizedPhone &&
            normalizedPhone.includes(normalizedSearchQueryForPhone)
          );
        }),
      ) ||
      filteredCollaborators.some((collaborator) => {
        const normalizedCollaboratorPhone = collaborator.phone_number?.replace(
          /\D/g,
          "",
        );
        return (
          normalizedCollaboratorPhone &&
          normalizedCollaboratorPhone.includes(normalizedSearchQueryForPhone)
        );
      });

    if (phoneExists) return null;

    return {
      id: trimmedSearchQuery,
      name: "",
      phoneNumbers: [trimmedSearchQuery],
      profileUrl: undefined,
      type: ContactType.NEW_CONTACT,
    };
  };

  const newContactFromPhone = createNewContactFromPhone();

  // Combine all contacts including the new one from phone
  const allFilteredContacts = newContactFromPhone
    ? [...filteredContacts, newContactFromPhone]
    : filteredContacts;

  const isUserSelected = (contactId: string) =>
    selectedUsers.some((user) => user.id === contactId);

  const renderContactItem = ({ item: contact }: { item: Contact }) => {
    const displayText = contact.name || contact.phoneNumbers[0];
    const userName = contact.name || t("invite.user");

    return (
      <Pressable onPress={() => onUserSelect(contact)}>
        <HStack className="gap-3 items-center flex flex-row py-3">
          <CustomAvatar
            userName={userName}
            profileUrl={contact.profileUrl}
            size="md"
          />
          <Box className="flex-1">
            <HStack className="items-center justify-between">
              <Box className="flex-1 pr-2">
                <Text
                  className="font-semibold text-base"
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {displayText}
                </Text>
              </Box>
              <Box className="w-[20px] h-[20px] flex justify-center items-center min-w-[20px]">
                {isUserSelected(contact.id) ? (
                  <ContactSelectorIcon />
                ) : (
                  <Box className="w-[20px] h-[20px] border border-gray-400 rounded-full"></Box>
                )}
              </Box>
            </HStack>
          </Box>
        </HStack>
      </Pressable>
    );
  };

  const renderCollaboratorItem = ({
    item: collaborator,
  }: {
    item: ExistingCollaborator;
  }) => {
    const displayText =
      collaborator.display_name ||
      collaborator.first_name ||
      collaborator.last_name ||
      collaborator.phone_number;
    return (
      <Pressable
        onPress={() => {
          const contact: Contact = {
            id: collaborator.user_uuid,
            name: collaborator.display_name,
            phoneNumbers: [collaborator.phone_number],
            profileUrl: collaborator.profile_url || undefined,
            type: ContactType.COLLABORATOR,
          };
          onUserSelect(contact);
        }}
      >
        <HStack className="gap-3 items-center flex flex-row py-3">
          <CustomAvatar
            userName={displayText}
            profileUrl={collaborator.profile_url || undefined}
            size="md"
          />
          <Box className="flex-1">
            <HStack className="items-center justify-between">
              <Box className="flex-1 pr-2">
                <Text
                  className="font-semibold text-base"
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {displayText}
                </Text>
              </Box>
              <Box className="w-[20px] h-[20px] flex justify-center items-center min-w-[20px]">
                {isUserSelected(collaborator.user_uuid) ? (
                  <ContactSelectorIcon />
                ) : (
                  <Box className="w-[20px] h-[20px] border border-gray-400 rounded-full"></Box>
                )}
              </Box>
            </HStack>
          </Box>
        </HStack>
      </Pressable>
    );
  };

  return (
    <View className="flex-1">
      <ScrollView
        className="flex-1 p-6"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 20 }}
      >
        {/* Error Message */}
        {error && (
          <View className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <Text className="text-red-600 text-sm font-medium text-center">
              {error}
            </Text>
          </View>
        )}
        {/* Hidden PhoneInput for validation */}
        <PhoneInput
          ref={phoneInputRef}
          defaultCode="SG"
          layout="first"
          containerStyle={{ display: "none" }}
        />
        {/* Selected Users */}
        {selectedUsers.length > 0 && (
          <View className="mb-4">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 0 }}
            >
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  width: Math.max(
                    Math.ceil(selectedUsers.length / 2) * 200,
                    400,
                  ), // Calculate width for flexible chips
                  minWidth: 400,
                }}
              >
                {selectedUsers.map((user, index) => (
                  <View
                    key={user.id || `selected-user-${index}`}
                    style={{
                      paddingHorizontal: 4,
                      paddingVertical: 2,
                      marginBottom: 4,
                    }}
                  >
                    <SelectedUserChip
                      user={user}
                      onUserDeselect={onUserDeselect}
                    />
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        )}

        {/* User Access Section */}
        {/*
        <VStack className="mb-6">
          <Text className="text-sm text-typography-600 font-semibold mb-3">
            {t("invite.userAccess")}
          </Text>
          <PopoverInput
            label={
              accessOptions.find((opt) => opt.value === selectedAccess)
                ?.label || t("invite.selectAccessLevel")
            }
            options={accessOptions.map((option) => ({
              label: option.label,
              value: option.value,
              onPress: () => setSelectedAccess(option.value),
            }))}
            activeValue={selectedAccess}
          />
        </VStack>
        */}

        {/* Existing Collaborators - Always show */}
        {isLoadingCollaborators ? (
          <VStack className="mb-6">
            <Text className="text-sm text-typography-600 font-semibold mb-3">
              {t("invite.existingCollaborators")}
            </Text>
            <Box className="bg-white rounded-lg px-4 py-4 border border-[#DDDCDB]">
              <Text className="text-center text-typography-500">
                {t("invite.loading")}
              </Text>
            </Box>
          </VStack>
        ) : filteredCollaborators.length > 0 ? (
          <VStack className="mb-6">
            <Text className="text-sm text-typography-600 font-semibold mb-3">
              {t("invite.existingCollaborators")}
            </Text>
            <Box className="bg-white rounded-lg border border-[#DDDCDB]">
              <FlatList
                data={filteredCollaborators}
                keyExtractor={(item, index) =>
                  `${item.user_uuid || "collaborator"}-${index}`
                }
                renderItem={({ item }) => renderCollaboratorItem({ item })}
                ItemSeparatorComponent={() => <Divider className="my-1" />}
                scrollEnabled={false}
                nestedScrollEnabled={true}
                contentContainerStyle={{ paddingHorizontal: 16 }}
                removeClippedSubviews={true}
                maxToRenderPerBatch={10}
                updateCellsBatchingPeriod={50}
                initialNumToRender={10}
                windowSize={10}
              />
            </Box>
          </VStack>
        ) : null}

        {/* Invite to OnSite - Show if has contacts permission OR if there's a new contact from phone */}
        {(hasContactsPermission || newContactFromPhone) && (
          <VStack className="mb-6">
            <Text className="text-sm text-typography-600 font-semibold mb-3">
              {t("invite.inviteToOnSite")}
            </Text>
            {allFilteredContacts.length > 0 ? (
              <Box className="bg-white rounded-lg border border-[#DDDCDB]">
                <FlatList
                  data={allFilteredContacts}
                  keyExtractor={(item, index) =>
                    `${item.id || "contact"}-${index}`
                  }
                  renderItem={({ item }) => renderContactItem({ item })}
                  ItemSeparatorComponent={() => <Divider className="my-1" />}
                  scrollEnabled={false}
                  nestedScrollEnabled={true}
                  contentContainerStyle={{ paddingHorizontal: 16 }}
                  removeClippedSubviews={true}
                  maxToRenderPerBatch={10}
                  updateCellsBatchingPeriod={50}
                  initialNumToRender={10}
                  windowSize={10}
                />
              </Box>
            ) : (
              <Box className="bg-white rounded-lg px-4 py-4 border border-[#DDDCDB]">
                <Text className="text-center text-typography-500">
                  {normalizedSearchQuery.length < MIN_SEARCH_LENGTH
                    ? t("invite.startTypingToSearch", {
                        minLength: MIN_SEARCH_LENGTH,
                      })
                    : t("invite.noContactsFound")}
                </Text>
              </Box>
            )}
          </VStack>
        )}
      </ScrollView>

      {/* Loading overlay when loading collaborators */}
      {isLoadingCollaborators && (
        <LoadingIndicator
          overlay={true}
          mode="dark"
          size={80}
          overlayBackgroundColor="rgba(255, 255, 255, 0.8)"
        />
      )}
    </View>
  );
};

export default SelectUsersStage;
