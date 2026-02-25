import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/ui/text";

interface FloatingActionButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  className?: string;
  containerClassName?: string;
}

const FloatingActionButton = ({
  label,
  onPress,
  disabled = false,
  className = "bg-[#0DA6F2] rounded-full py-[10px] mt-1 w-full",
  containerClassName = "absolute bottom-0 left-0 right-0 flex justify-center items-center z-10 px-5",
}: FloatingActionButtonProps) => {
  return (
    <View className={containerClassName} style={{ bottom: 20 }}>
      <TouchableOpacity
        className={className}
        style={{
          shadowColor: "#003651",
          shadowOffset: {
            width: 0,
            height: 0,
          },
          shadowOpacity: 0.2,
          shadowRadius: 20,
          elevation: 8,
          opacity: disabled ? 0.5 : 1,
        }}
        onPress={onPress}
        disabled={disabled}
      >
        <Text className="text-white text-lg font-semibold text-center">
          {label}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

export default FloatingActionButton;
