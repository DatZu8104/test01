import { Text, TouchableOpacity } from "react-native";
type FilterButtonProps = {
  label: string;
  isActive: boolean;
  onPress: () => void;
};
const FilterButton = ({ label, isActive, onPress }: FilterButtonProps) => {
  return (
    <TouchableOpacity
      className={`flex-1 py-2 rounded-lg items-center justify-center  ${
        isActive ? "border-1 border-[#8C8D8D] bg-[#F6F6F6] border" : "border-0"
      }`}
      onPress={onPress}
    >
      <Text
        className={`${isActive ? "font-medium" : "font-normal"} text-black text-sm`}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
};
export default FilterButton;
