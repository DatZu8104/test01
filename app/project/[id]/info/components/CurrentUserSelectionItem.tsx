import CustomAvatar from "@/components/CustomAvatar";
import ContactSelectorIcon from "@/components/svg/ContactSelector";
import { Text } from "@/components/ui/text";
import type { User } from "@/hooks/useGetUsers";
import { TouchableOpacity, View } from "react-native";

interface CurrentUserSelectionItemProps {
  user: User;
  isSelected: boolean;
  onSelect: (user: User) => void;
  onDeselect: (userId: string) => void;
  className?: string;
}
const CurrentUserSelectionItem = ({
  user,
  isSelected,
  onSelect,
  onDeselect,
  className = "flex-row border border-[#E6E6E6] bg-white rounded-[20px] py-3 px-4 items-center justify-between mb-5",
}: CurrentUserSelectionItemProps) => {
  return (
    <View className={className}>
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
      {isSelected ? (
        <TouchableOpacity onPress={() => onDeselect(user.user_uuid)}>
          <ContactSelectorIcon />
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          className="w-[20px] h-[20px] border border-[#535252] rounded-full"
          onPress={() => onSelect(user)}
        />
      )}
    </View>
  );
};

export default CurrentUserSelectionItem;
