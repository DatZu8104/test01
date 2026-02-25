import moment from "moment";
import { Text, TouchableOpacity, View } from "react-native";

type DatePickerButtonProps = {
  label: string;
  subtitle: string;
  date: Date | null;
  onPress: () => void;
};
const DatePickerButton = ({
  label,
  subtitle,
  date,
  onPress,
}: DatePickerButtonProps) => {
  const formatDate = (date: Date | null) => {
    return moment(date).format("MMM D, YYYY");
  };

  return (
    <TouchableOpacity
      className="border-[#D3D3D3] rounded-lg border flex-1 flex-row items-center justify-between bg-white px-2 py-1"
      onPress={onPress}
    >
      <View className="flex-col">
        <View className="flex-row items-center">
          <Text className="text-[#8C8C8C] text-xs font-semibold mb-1 mr-1">
            {label}
          </Text>
          <Text className="text-[#8C8C8C] text-xs font-normal mb-1">
            ({subtitle})
          </Text>
        </View>
        {date ? (
          <Text className="text-black text-base font-normal">
            {formatDate(date)}
          </Text>
        ) : (
          <Text className="text-[#8C8C8C] text-base font-normal">None</Text>
        )}
      </View>
    </TouchableOpacity>
  );
};
export default DatePickerButton;
