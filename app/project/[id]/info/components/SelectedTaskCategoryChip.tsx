import CloseIcon from "@/components/svg/CloseIcon";
import { HStack } from "@/components/ui/hstack";
import randomColor from "randomcolor";
import { Pressable, Text } from "react-native";

interface SelectedTaskCategoryChipProps {
  taskCategory: string;
  onTaskCategoryDeselect?: (taskCategory: string) => void;
}

const getTagColor = (tag: string) => {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) {
    const char = tag.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return randomColor({
    seed: Math.abs(hash),
    luminosity: "bright",
  });
};

const hexToRgba = (hex: string, opacity: number = 0.15) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return `rgba(0, 0, 0, ${opacity})`;

  const r = parseInt(result[1], 16);
  const g = parseInt(result[2], 16);
  const b = parseInt(result[3], 16);

  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
};

export const SelectedTaskCategoryChip = ({
  taskCategory,
  onTaskCategoryDeselect,
}: SelectedTaskCategoryChipProps) => {
  const tagColor = getTagColor(taskCategory);
  const backgroundColor = hexToRgba(tagColor, 0.15);

  return (
    <HStack
      className="items-center gap-2 rounded-full pl-4 pr-2 py-2 w-max max-w-[220px]"
      style={{
        borderWidth: 1.5,
        borderColor: tagColor,
        backgroundColor: backgroundColor,
      }}
      key={taskCategory}
    >
      <Text
        className="font-medium text-[16px] max-w-[140px]"
        style={{ color: tagColor }}
        numberOfLines={1}
        ellipsizeMode="tail"
      >
        {taskCategory}
      </Text>
      <Pressable
        onPress={() => onTaskCategoryDeselect?.(taskCategory)}
        className="rounded-full"
      >
        <CloseIcon color={tagColor} />
      </Pressable>
    </HStack>
  );
};
