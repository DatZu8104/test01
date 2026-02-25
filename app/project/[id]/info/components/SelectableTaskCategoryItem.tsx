import { memo } from "react";
import { TouchableOpacity, View } from "react-native";
import ContactSelectorIcon from "@/components/svg/ContactSelector";
import { Text } from "@/components/ui/text";

type SelectableTaskCategoryItemProps = {
  category: string;
  isLastCategory: boolean;
  isSelected: boolean;
  onSelect: (category: string) => void;
  onDeselect: (category: string) => void;
};

const SelectableTaskCategoryItem = memo(
  ({
    category,
    isLastCategory,
    isSelected,
    onSelect,
    onDeselect,
  }: SelectableTaskCategoryItemProps) => {
    return (
      <View
        className={`flex-row items-center justify-between py-3 ${
          !isLastCategory ? "border-b border-[#E6E6E6]" : ""
        }`}
      >
        <View className="flex-row items-center gap-3">
          <Text className="font-medium text-lg text-black">{category}</Text>
        </View>
        {isSelected ? (
          <TouchableOpacity onPress={() => onDeselect(category)}>
            <ContactSelectorIcon />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            className="w-[20px] h-[20px] border border-[#535252] rounded-full"
            onPress={() => onSelect(category)}
          />
        )}
      </View>
    );
  },
);

SelectableTaskCategoryItem.displayName = "SelectableTaskCategoryItem";

export default SelectableTaskCategoryItem;
