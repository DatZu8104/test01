import CustomAvatar from "@/components/CustomAvatar";
import CustomCheckBox from "@/components/CustomCheckBox";
import Input from "@/components/Input";
import SafeAreaViewWrapper from "@/components/SafeAreaViewWrapper";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { SearchIcon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import useGetUsers, { User } from "@/hooks/useGetUsers";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dimensions,
  FlatList,
  Modal,
  TouchableOpacity,
  View,
} from "react-native";

export type CreatorUser = {
  id: string;
  name: string;
  initials: string;
  profileUrl?: string;
  isMe?: boolean;
};

type CreatorSelectBottomSheetProps = {
  isOpen: boolean;
  onClose: () => void;
  onDone: (selectedUsers: CreatorUser[]) => void;
  projectId: string;
  initialSelectedUsers?: CreatorUser[];
};

const CreatorSelectBottomSheet = ({
  isOpen,
  onClose,
  onDone,
  projectId,
  initialSelectedUsers = [],
}: CreatorSelectBottomSheetProps) => {
  const { t } = useTranslation("project");
  const { t: tCommon } = useTranslation("common");
  const { users: allUsers, isLoading } = useGetUsers(projectId);
  const { data: currentUser } = useGetCurrentUser();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUsers, setSelectedUsers] =
    useState<CreatorUser[]>(initialSelectedUsers);
  const window = Dimensions.get("window");
  const prevIsOpenRef = useRef(isOpen);

  useEffect(() => {
    const wasClosed = !prevIsOpenRef.current;
    const isNowOpen = isOpen;

    if (wasClosed && isNowOpen) {
      setSelectedUsers(initialSelectedUsers);
      setSearchQuery("");
    }

    prevIsOpenRef.current = isOpen;
  }, [isOpen, initialSelectedUsers]);

  const creatorUsers: CreatorUser[] = useMemo(() => {
    if (!allUsers || allUsers.length === 0) return [];
    return allUsers.map((user: User) => {
      const isMe =
        currentUser?.user_uuid === user.user_uuid ||
        currentUser?.user_uuid === user.id;

      // Get initials from display_name
      const getInitials = (name: string): string => {
        if (!name || name.trim().length === 0) return "U";
        const trimmedName = name.trim();
        const words = trimmedName.split(/\s+/);
        if (words.length === 1) {
          return trimmedName.substring(0, 2).toUpperCase();
        } else {
          return words
            .slice(0, 2)
            .map((word) => word.charAt(0))
            .join("")
            .toUpperCase();
        }
      };

      return {
        id: user.user_uuid || user.id,
        name: user.display_name || user.sendbirdUser?.nickname || "Unknown",
        initials: getInitials(
          user.display_name || user.sendbirdUser?.nickname || "",
        ),
        profileUrl: user.profile_url || user.sendbirdUser?.profile_url,
        isMe,
      };
    });
  }, [allUsers, currentUser]);

  // Separate "Me" user and other users
  const meUser = creatorUsers.find((u) => u.isMe);
  const otherUsers = creatorUsers.filter((u) => !u.isMe);

  const filteredUsers = useMemo(() => {
    if (!searchQuery.trim()) return otherUsers;
    const query = searchQuery.toLowerCase();
    return otherUsers.filter(
      (user) =>
        user.name.toLowerCase().includes(query) ||
        user.initials.toLowerCase().includes(query),
    );
  }, [otherUsers, searchQuery]);

  // Check if user is selected
  const isUserSelected = (userId: string) => {
    return selectedUsers.some((u) => u.id === userId);
  };

  // Toggle user selection
  const toggleUser = (user: CreatorUser) => {
    setSelectedUsers((prev) => {
      const isSelected = prev.some((u) => u.id === user.id);
      if (isSelected) {
        return prev.filter((u) => u.id !== user.id);
      } else {
        return [...prev, user];
      }
    });
  };

  // Remove user from selection
  const removeUser = (userId: string) => {
    setSelectedUsers((prev) => prev.filter((u) => u.id !== userId));
  };

  // Handle Done button
  const handleDone = () => {
    onDone(selectedUsers);
    onClose();
  };

  // Handle Cancel/Close - reset to initial state
  const handleClose = () => {
    setSelectedUsers(initialSelectedUsers);
    setSearchQuery("");
    onClose();
  };

  // Render user item
  const renderUserItem = useCallback(
    ({ item: user }: { item: CreatorUser }) => {
      const selected = selectedUsers.some((u) => u.id === user.id);
      return (
        <TouchableOpacity onPress={() => toggleUser(user)}>
          <HStack className="items-center py-3 px-4">
            <CustomAvatar
              size="md"
              profileUrl={user.profileUrl}
              userName={user.name}
            />
            <Box className="flex-1 ml-3">
              <Text size="md" className="color-typography-900">
                {user.name}
              </Text>
            </Box>
            <CustomCheckBox active={selected} />
          </HStack>
        </TouchableOpacity>
      );
    },
    [selectedUsers],
  );

  if (!isOpen) return null;

  return (
    <Modal
      animationType="slide"
      onRequestClose={handleClose}
      statusBarTranslucent={true}
      transparent={true}
      visible={isOpen}
    >
      <View
        className="flex-1 justify-end"
        style={{
          backgroundColor: "rgba(0, 0, 0, 0.5)",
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
          }}
          useInsets
        >
          <VStack className="flex-1 ">
            {/* Header */}
            <HStack className="items-center justify-between px-4 py-3 border-b border-gray-200 bg-white">
              <TouchableOpacity onPress={handleClose}>
                <Text size="md" className="color-info-500">
                  {tCommon("actions.cancel")}
                </Text>
              </TouchableOpacity>
              <Text size="lg" className="color-typography-900 font-bold">
                {t("info.selectUsers")}
              </Text>
              <TouchableOpacity onPress={handleDone}>
                <Text size="md" className="color-info-500">
                  {tCommon("actions.done")}
                </Text>
              </TouchableOpacity>
            </HStack>

            {/* Search Bar */}
            <Box className="p-3">
              <Input
                placeholder={t("info.searchForUsers")}
                icon={SearchIcon}
                fieldProps={{
                  value: searchQuery,
                  onChangeText: setSearchQuery,
                }}
              />
            </Box>

            {/* Selected Users Tags */}
            {selectedUsers.length > 0 && (
              <Box className="px-4 py-2 border border-border-100">
                <HStack className="flex-wrap gap-2">
                  {selectedUsers.map((user) => (
                    <Box
                      key={user.id}
                      className="bg-info-0 border border-info-200 rounded-full p-1 flex-row items-center gap-1.5"
                    >
                      <CustomAvatar
                        size="sm"
                        profileUrl={user.profileUrl}
                        userName={user.name}
                      />
                      <Text size="sm" className="color-typography-900">
                        {user.isMe ? "Me" : user.name}
                      </Text>
                      <TouchableOpacity onPress={() => removeUser(user.id)}>
                        <Ionicons name="close" size={14} color="#0B8DCD" />
                      </TouchableOpacity>
                    </Box>
                  ))}
                </HStack>
              </Box>
            )}

            {/* Content */}
            <Box className="flex-1 bg-secondary-100">
              {isLoading ? (
                <Box className="px-4 py-8 items-center">
                  <Text size="md" className="color-typography-400">
                    Loading users...
                  </Text>
                </Box>
              ) : (
                <>
                  {/* Me Section */}
                  {meUser && (
                    <Box className="mt-4 mx-4 bg-white rounded-[20px] border border-border-100 overflow-hidden">
                      <TouchableOpacity onPress={() => toggleUser(meUser)}>
                        <HStack className="items-center py-3 px-4">
                          <CustomAvatar
                            size="md"
                            profileUrl={meUser.profileUrl}
                            userName={meUser.name}
                          />
                          <Box className="flex-1 ml-3">
                            <Text size="md" className="color-typography-900">
                              Me
                            </Text>
                          </Box>
                          <CustomCheckBox active={isUserSelected(meUser.id)} />
                        </HStack>
                      </TouchableOpacity>
                    </Box>
                  )}

                  {/* All users header */}
                  {filteredUsers.length > 0 && (
                    <Box className="px-4 pt-4 pb-2">
                      <Text
                        size="md"
                        className="color-typography-600 font-semibold"
                      >
                        All users
                      </Text>
                    </Box>
                  )}

                  {/* Users list container */}
                  {filteredUsers.length > 0 ? (
                    <Box className="mx-4 mb-4 bg-white rounded-[20px] border border-border-100 overflow-hidden">
                      <FlatList
                        data={filteredUsers}
                        keyExtractor={(item) => item.id}
                        renderItem={renderUserItem}
                        ItemSeparatorComponent={() => (
                          <Box className="h-[1px] bg-gray-100 mx-4" />
                        )}
                        scrollEnabled={false}
                      />
                    </Box>
                  ) : (
                    <Box className="px-4 py-8 items-center">
                      <Text size="md" className="color-typography-400">
                        No users found
                      </Text>
                    </Box>
                  )}
                </>
              )}
            </Box>
          </VStack>
        </SafeAreaViewWrapper>
      </View>
    </Modal>
  );
};

export default CreatorSelectBottomSheet;
