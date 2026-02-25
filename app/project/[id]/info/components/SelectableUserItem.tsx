import { memo } from "react";
import { TouchableOpacity, View } from "react-native";
import CustomAvatar from "@/components/CustomAvatar";
import ContactSelectorIcon from "@/components/svg/ContactSelector";
import { Text } from "@/components/ui/text";
import type { User } from "@/hooks/useGetUsers";

type SelectableUserItemProps = {
  user: User;
  isLastUser: boolean;
  isUserSelected: (userId: string) => boolean;
  handleSelect: (user: User) => void;
  handleDeselect: (userId: string) => void;
};

const SelectableUserItem = memo(
  ({
    user,
    isLastUser,
    handleSelect,
    isUserSelected,
    handleDeselect,
  }: SelectableUserItemProps) => {
    return (
      <View
        className={`flex-row items-center justify-between py-2 ${
          !isLastUser ? "border-b border-[#E6E6E6]" : ""
        }`}
      >
        <View className="flex-row items-center gap-3">
          <CustomAvatar
            size="md"
            profileUrl={user.profile_url || undefined}
            userName={user.display_name}
          />
          <Text className="font-medium text-lg text-black">
            {user.display_name}
          </Text>
        </View>
        {isUserSelected(user.user_uuid) ? (
          <TouchableOpacity onPress={() => handleDeselect(user.user_uuid)}>
            <ContactSelectorIcon />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            className="w-[20px] h-[20px] border border-[#535252] rounded-full"
            onPress={() => handleSelect(user)}
          />
        )}
      </View>
    );
  },
);

SelectableUserItem.displayName = "SelectableUserItem";

export default SelectableUserItem;
