import Input from "@/components/Input";
import SafeAreaViewWrapper from "@/components/SafeAreaViewWrapper";
import { SearchIcon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import { User } from "@/hooks/useGetUsers";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Dimensions, Modal, Pressable, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import CurrentUserSelectionItem from "./CurrentUserSelectionItem";
import { UserModalType } from "./filterTypes";
import SelectableTaskCategoryList from "./SelectableTaskCategoryList";
import SelectableUserList from "./SelectableUserList";
import SelectedTaskCategoriesChipList from "./SelectedTaskCategoriesChipList";
import SelectedUsersChipList from "./SelectedUsersChipList";

type UserSelectionModalProps = {
  visible: boolean;
  type: UserModalType;
  onClose: () => void;
  onSelectUser?: (users: User[]) => void;
  onSelectTaskCategories?: (categories: string[]) => void;
  selectedUsers?: User[];
  selectedTaskCategories?: string[];
};
const UserSelectionModal = ({
  visible,
  onClose,
  type,
  onSelectUser,
  onSelectTaskCategories,
  selectedUsers = [],
  selectedTaskCategories = [],
}: UserSelectionModalProps) => {
  const { t } = useTranslation("project");
  const window = Dimensions.get("window");
  const { data: currentUser } = useGetCurrentUser();
  const [searchQuery, setSearchQuery] = useState("");

  const [updatedSelectedUsers, setUpdatedSelectedUsers] =
    useState<User[]>(selectedUsers);
  const [updatedSelectedTaskCategories, setUpdatedSelectedTaskCategories] =
    useState<string[]>(selectedTaskCategories);

  const handleSelectTaskCategory = (category: string) => {
    setUpdatedSelectedTaskCategories([
      ...updatedSelectedTaskCategories,
      category,
    ]);
  };
  const handleDeselectTaskCategory = (category: string) => {
    setUpdatedSelectedTaskCategories(
      updatedSelectedTaskCategories.filter((c) => c !== category),
    );
  };
  const handleSelectUsers = (user: User) => {
    setUpdatedSelectedUsers([...updatedSelectedUsers, user]);
  };
  const handleDeselectUsers = (userId: string) => {
    setUpdatedSelectedUsers(
      updatedSelectedUsers.filter((u) => u.user_uuid !== userId),
    );
  };
  const handleDone = () => {
    if (isTaskCategory && onSelectTaskCategories) {
      onSelectTaskCategories(updatedSelectedTaskCategories);
    } else if (onSelectUser) {
      onSelectUser(updatedSelectedUsers);
    }
    onClose();
  };
  const renderTitle = () => {
    if (type === UserModalType.ASSIGNEE) {
      return t("info.userSelectionModal.selectAssignee");
    }
    if (type === UserModalType.CREATED_BY) {
      return t("info.userSelectionModal.selectCreatedBy");
    }
    if (type === UserModalType.TASK_CATEGORY) {
      return t("info.userSelectionModal.selectCategory");
    }
  };
  const isTaskCategory = type === UserModalType.TASK_CATEGORY;
  const isUserSelected = (userId: string) => {
    return updatedSelectedUsers.some((u) => u.user_uuid === userId);
  };

  return (
    <Modal
      visible={visible}
      onRequestClose={onClose}
      animationType="slide"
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
            backgroundColor: "#F6F6F6",
            height: "92%",
            width: "100%",
            borderTopLeftRadius: 10,
            borderTopRightRadius: 10,
            overflow: "hidden",
            backdropFilter: "blur(10px)",
          }}
        >
          <VStack className="bg-white">
            <View className="flex-row items-center justify-between px-6 py-3">
              <Pressable accessibilityRole="button" onPress={onClose}>
                <Text className="font-medium text-lg text-[#007AFF]">
                  {t("info.userSelectionModal.cancel")}
                </Text>
              </Pressable>
              <Text className="font-medium text-lg text-black">
                {renderTitle()}
              </Text>
              {(
                isTaskCategory
                  ? updatedSelectedTaskCategories.length > 0
                  : updatedSelectedUsers.length > 0
              ) ? (
                <Pressable onPress={handleDone} accessibilityRole="button">
                  <Text className="font-medium text-lg text-[#007AFF]">
                    {t("info.userSelectionModal.done")}
                  </Text>
                </Pressable>
              ) : (
                <Text className="font-medium text-lg text-[#B3B3B3]">
                  {t("info.userSelectionModal.done")}
                </Text>
              )}
            </View>
            <VStack className="gap-4 mb-4 p-2 py-0 bg-white">
              <Input
                className="min-h-[40] h-auto"
                placeholder={
                  isTaskCategory
                    ? t("info.userSelectionModal.searchCategories")
                    : t("info.userSelectionModal.searchUsers")
                }
                fieldProps={{
                  onChangeText: (text: string) => {
                    setSearchQuery(text);
                  },
                  value: searchQuery || "",
                }}
                icon={SearchIcon}
              />
            </VStack>
            {isTaskCategory ? (
              <SelectedTaskCategoriesChipList
                categories={updatedSelectedTaskCategories}
                onCategoryDeselect={handleDeselectTaskCategory}
              />
            ) : (
              <SelectedUsersChipList
                users={updatedSelectedUsers}
                onUserDeselect={handleDeselectUsers}
              />
            )}
          </VStack>
          <ScrollView className="px-6 py-5">
            {!isTaskCategory && currentUser && (
              <CurrentUserSelectionItem
                user={currentUser as User}
                isSelected={isUserSelected(currentUser.user_uuid)}
                onSelect={handleSelectUsers}
                onDeselect={handleDeselectUsers}
              />
            )}
            <View>
              <Text className="font-medium text-sm text-[#737373] mb-3">
                {isTaskCategory
                  ? t("info.userSelectionModal.allCategories")
                  : t("info.userSelectionModal.allUsers")}
              </Text>
            </View>
            {!isTaskCategory && (
              <SelectableUserList
                searchQuery={searchQuery}
                selectedUsers={updatedSelectedUsers}
                onSelect={handleSelectUsers}
                onDeselect={handleDeselectUsers}
                excludeUserIds={currentUser ? [currentUser.user_uuid] : []}
              />
            )}
            {isTaskCategory && (
              <SelectableTaskCategoryList
                searchQuery={searchQuery}
                selectedCategories={updatedSelectedTaskCategories}
                onSelect={handleSelectTaskCategory}
                onDeselect={handleDeselectTaskCategory}
              />
            )}
          </ScrollView>
        </SafeAreaViewWrapper>
      </View>
    </Modal>
  );
};
export default UserSelectionModal;
