import CustomIcon from "@/components/CustomIcon/CustomIcon";
import { Text, TouchableOpacity, View } from "react-native";

type RadioOptionProps = {
  label: string;
  isActive: boolean;
  onPress: () => void;
};
const RadioOption = ({ label, isActive, onPress }: RadioOptionProps) => {
  return (
    <View className="w-full flex-row items-center justify-between text-black font-normal mb-3 text-base">
      <Text>{label}</Text>
      <TouchableOpacity onPress={onPress}>
        <CustomIcon
          name={isActive ? "checked-radio" : "unchecked-radio"}
          size={20}
          color={isActive ? "#0DA6F2" : "#A5A3A3"}
        />
      </TouchableOpacity>
    </View>
  );
};
export default RadioOption;
