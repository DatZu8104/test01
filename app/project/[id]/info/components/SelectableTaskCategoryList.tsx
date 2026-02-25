import { useMemo } from "react";
import { View } from "react-native";
import { LIST_TAGS } from "@/app/create-edit-todo";
import SelectableTaskCategoryItem from "@/app/project/[id]/info/components/SelectableTaskCategoryItem";

interface SelectableTaskCategoryListProps {
  searchQuery: string;
  selectedCategories: string[];
  onSelect: (category: string) => void;
  onDeselect: (category: string) => void;
  className?: string;
}

const SelectableTaskCategoryList = ({
  searchQuery,
  selectedCategories,
  onSelect,
  onDeselect,
  className = "flex-col border border-[#E6E6E6] bg-white rounded-[20px] px-4 py-1 mb-5",
}: SelectableTaskCategoryListProps) => {
  const allTaskCategories = useMemo(() => {
    return LIST_TAGS;
  }, []);
  const filteredTaskCategories = useMemo(() => {
    if (!searchQuery.trim()) {
      return allTaskCategories;
    }
    const query = searchQuery.toLowerCase().trim();
    return allTaskCategories.filter((tag: string) =>
      tag.toLowerCase().includes(query),
    );
  }, [searchQuery, allTaskCategories]);
  const isCategorySelected = (category: string) => {
    return selectedCategories.includes(category);
  };
  if (filteredTaskCategories.length === 0) {
    return null;
  }
  return (
    <View className={className}>
      {filteredTaskCategories.map((category, index) => (
        <SelectableTaskCategoryItem
          key={category}
          category={category}
          isLastCategory={index === filteredTaskCategories.length - 1}
          isSelected={isCategorySelected(category)}
          onSelect={onSelect}
          onDeselect={onDeselect}
        />
      ))}
    </View>
  );
};

export default SelectableTaskCategoryList;
