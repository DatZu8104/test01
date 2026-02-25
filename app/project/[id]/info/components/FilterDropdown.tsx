import CustomIcon from "@/components/CustomIcon/CustomIcon";
import { Text, TouchableOpacity, View } from "react-native";

import { FilterDropdownType } from "./filterTypes";

type FilterDropdownProps = {
  label: string;
  placeholder: string;
  onPress?: () => void;
  selectedUsers?: string[];
  type: FilterDropdownType;
  selectedTaskCategories?: string[];
};

const FilterDropdown = ({
  type,
  label,
  placeholder,
  onPress,
  selectedUsers,
  selectedTaskCategories,
}: FilterDropdownProps) => {
  const getDisplayText = () => {
    if (type === FilterDropdownType.USER) {
      if (!selectedUsers?.length || selectedUsers.length === 0) {
        return placeholder;
      }
      const firstName = selectedUsers[0];
      if (selectedUsers.length === 1) {
        return firstName;
      }
      if (selectedUsers.length === 2) {
        return `${firstName} and ${selectedUsers[1]}`;
      }
      // 3+ users
      return `${firstName} +${selectedUsers.length - 1}`;
    }

    if (type === FilterDropdownType.TASK_CATEGORY) {
      if (
        !selectedTaskCategories?.length ||
        selectedTaskCategories.length === 0
      ) {
        return placeholder;
      }
      const firstCategory = selectedTaskCategories[0];
      if (selectedTaskCategories.length === 1) {
        return firstCategory;
      }
      if (selectedTaskCategories.length === 2) {
        return `${firstCategory} and ${selectedTaskCategories[1]}`;
      }
      // 3+ categories
      return `${firstCategory} +${selectedTaskCategories.length - 1}`;
    }
    return placeholder;
  };

  const displayText = getDisplayText();
  const hasSelectedUsers = selectedUsers?.length
    ? selectedUsers?.length > 0
    : false;

  const hasSelectedTaskCategories = selectedTaskCategories?.length
    ? selectedTaskCategories?.length > 0
    : false;

  return (
    <View className="border-b border-[#E6E6E6] mb-4">
      <Text className="font-semibold text-base text-black mb-3">{label}</Text>
      <TouchableOpacity
        className={`rounded-lg border w-full flex-row items-center justify-between text-black font-normal mb-5 text-base p-3 ${hasSelectedUsers || hasSelectedTaskCategories ? "bg-[#ECF8FE] border-[#A2DDFA]" : "bg-white border-[#D3D3D3]"}`}
        onPress={onPress}
      >
        {hasSelectedUsers || hasSelectedTaskCategories ? (
          <View className="flex-1 flex-row items-center gap-2 mr-2">
            <Text
              className="text-[#0B8DCD] flex-1"
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {displayText}
            </Text>
          </View>
        ) : (
          <Text className="flex-1 mr-2" numberOfLines={1} ellipsizeMode="tail">
            {displayText}
          </Text>
        )}
        <CustomIcon
          name="chevrons-up-down"
          size={20}
          color={
            hasSelectedUsers || hasSelectedTaskCategories ? "#0B8DCD" : "black"
          }
        />
      </TouchableOpacity>
    </View>
  );
};

export default FilterDropdown;
