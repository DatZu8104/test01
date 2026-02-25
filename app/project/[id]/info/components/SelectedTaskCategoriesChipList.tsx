import { View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import { SelectedTaskCategoryChip } from "@/app/project/[id]/info/components/SelectedTaskCategoryChip";

interface SelectedTaskCategoriesChipListProps {
  categories: string[];
  onCategoryDeselect: (category: string) => void;
  className?: string;
}

const SelectedTaskCategoriesChipList = ({
  categories,
  onCategoryDeselect,
  className = "bg-white border border-[#DDDCDB] py-3 px-4",
}: SelectedTaskCategoriesChipListProps) => {
  if (categories.length === 0) {
    return null;
  }
  return (
    <View className={className}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 0 }}
      >
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            width: Math.max(Math.ceil(categories.length / 2) * 200, 400),
            minWidth: 400,
          }}
        >
          {categories.map((category, index) => (
            <View
              key={`${category}-${index}`}
              style={{
                paddingHorizontal: 4,
                paddingVertical: 2,
              }}
            >
              <SelectedTaskCategoryChip
                taskCategory={category}
                onTaskCategoryDeselect={() => onCategoryDeselect(category)}
              />
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

export default SelectedTaskCategoriesChipList;
