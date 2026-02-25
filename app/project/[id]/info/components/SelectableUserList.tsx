import SelectableUserItem from "@/app/project/[id]/info/components/SelectableUserItem";
import useGetUsers, { User } from "@/hooks/useGetUsers";
import { projectState } from "@/recoil/projectState";
import { useMemo } from "react";
import { View } from "react-native";
import { useRecoilState } from "recoil";

interface SelectableUserListProps {
  searchQuery: string;
  selectedUsers: User[];
  onSelect: (user: User) => void;
  onDeselect: (userId: string) => void;
  excludeUserIds?: string[];
  className?: string;
}

const SelectableUserList = ({
  searchQuery,
  selectedUsers,
  onSelect,
  onDeselect,
  excludeUserIds = [],
  className = "flex-col border border-[#E6E6E6] bg-white rounded-[20px] px-4 py-1 mb-5",
}: SelectableUserListProps) => {
  const [project] = useRecoilState(projectState);
  const { users, isLoading } = useGetUsers(project?.jiraProjectId || "");
  const filteredUsers = useMemo(() => {
    let userList = users || [];
    if (excludeUserIds.length > 0) {
      userList = userList.filter(
        (user) => !excludeUserIds.includes(user.user_uuid),
      );
    }
    if (!searchQuery.trim()) {
      return userList;
    }
    const query = searchQuery.toLowerCase().trim();
    return userList.filter((user) =>
      user.display_name.toLowerCase().includes(query),
    );
  }, [users, searchQuery, excludeUserIds]);
  const isUserSelected = (userId: string) => {
    return selectedUsers.some((u) => u.user_uuid === userId);
  };
  if (filteredUsers.length === 0) {
    return null;
  }
  return (
    <View className={className}>
      {filteredUsers.map((user, index) => (
        <SelectableUserItem
          key={user.user_uuid || user.id}
          user={user}
          isLastUser={index === filteredUsers.length - 1}
          handleSelect={onSelect}
          handleDeselect={onDeselect}
          isUserSelected={isUserSelected}
        />
      ))}
    </View>
  );
};

export default SelectableUserList;
