import CustomIcon from "@/components/CustomIcon/CustomIcon";
import { DateFilterType, DateRangeFilter } from "@/context/TaskFilterContext";
import { Text, View } from "react-native";
import DatePickerButton from "./DatePickerButton";
import RadioOption from "./RadioOption";

type DateFilterSectionProps = {
  title: string;
  activeOption: DateRangeFilter | null;
  onOptionChange: (option: DateRangeFilter | null) => void;
  startDate: Date | null;
  endDate: Date | null;
  onStartDatePress: () => void;
  onEndDatePress: () => void;
  // Translation function and keys
  t: (key: string) => string;
  type: DateFilterType;
};

const DateFilterSection = ({
  title,
  activeOption,
  onOptionChange,
  startDate,
  endDate,
  onStartDatePress,
  onEndDatePress,
  t,
  type,
}: DateFilterSectionProps) => {
  return (
    <View className="mb-4">
      <Text className="font-semibold text-base text-black mb-3">{title}</Text>
      <RadioOption
        label={t("info.filterModal.anyTime")}
        isActive={activeOption === DateRangeFilter.ANY_TIME}
        onPress={() => onOptionChange(DateRangeFilter.ANY_TIME)}
      />
      <RadioOption
        label={
          type === DateFilterType.DUE_DATE
            ? t("info.filterModal.thisWeek")
            : t("info.filterModal.thisWeekPast")
        }
        isActive={activeOption === DateRangeFilter.THIS_WEEK}
        onPress={() => onOptionChange(DateRangeFilter.THIS_WEEK)}
      />
      <RadioOption
        label={t("info.filterModal.todayOption")}
        isActive={activeOption === DateRangeFilter.TODAY}
        onPress={() => onOptionChange(DateRangeFilter.TODAY)}
      />
      {type === DateFilterType.DUE_DATE && (
        <RadioOption
          label={t("info.filterModal.overdue")}
          isActive={activeOption === DateRangeFilter.OVERDUE}
          onPress={() => onOptionChange(DateRangeFilter.OVERDUE)}
        />
      )}
      <View className="w-full border-b border-[#E6E6E6] mt-1 pb-5">
        <Text className="mb-2 text-black font-normal text-base ">
          {t("info.filterModal.custom")}
        </Text>
        <View className="w-full flex-row items-center justify-between">
          <DatePickerButton
            label={t("info.filterModal.start")}
            subtitle={t("info.filterModal.projectStart")}
            date={startDate}
            onPress={onStartDatePress}
          />
          <View className="mx-2">
            <CustomIcon name="arrow-right" size={24} color="black" />
          </View>
          <DatePickerButton
            label={t("info.filterModal.end")}
            subtitle={t("info.filterModal.today")}
            date={endDate}
            onPress={onEndDatePress}
          />
        </View>
      </View>
    </View>
  );
};

export default DateFilterSection;
