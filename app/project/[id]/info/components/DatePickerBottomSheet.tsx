import BottomSheet from "@/components/BottomSheet";
import DateTimePicker from "@react-native-community/datetimepicker";
import { View } from "react-native";

interface DatePickerBottomSheetProps {
  visible: boolean;
  value: Date | null;
  onClose: () => void;
  onChange: (date: Date) => void;
  minimumDate?: Date;
  maximumDate?: Date;
}

const DatePickerBottomSheet = ({
  visible,
  value,
  onClose,
  onChange,
  minimumDate,
  maximumDate,
}: DatePickerBottomSheetProps) => {
  if (!visible) return null;

  return (
    <BottomSheet
      fluid
      isBackdropVisible
      enablePanDownToClose
      snapPoints={["70%"]}
      index={0}
      onClose={onClose}
    >
      <View className="flex-1 justify-center items-center">
        <DateTimePicker
          display="inline"
          mode="date"
          value={value || new Date()}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          onChange={(event, selectedDate) => {
            if (selectedDate) {
              onChange(selectedDate);
              onClose();
            }
          }}
        />
      </View>
    </BottomSheet>
  );
};

export default DatePickerBottomSheet;
